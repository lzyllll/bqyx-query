"""Excel 导出服务（基于 openpyxl，对齐原有导出样式与列结构）。"""

from __future__ import annotations

from io import BytesIO

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter

from app.schemas import ChartDataResponse, ChartDataType, RankBoardItem

_THIN_SIDE = Side(style="thin", color="D1D5DB")
_BORDER = Border(top=_THIN_SIDE, left=_THIN_SIDE, bottom=_THIN_SIDE, right=_THIN_SIDE)
_HEADER_FILL = PatternFill(fill_type="solid", start_color="FFF7ED", end_color="FFF7ED")
_CENTER = Alignment(horizontal="center", vertical="center")
_LEFT = Alignment(horizontal="left", vertical="center")


def _to_bytes(wb: Workbook) -> bytes:
    buf = BytesIO()
    wb.save(buf)
    return buf.getvalue()


class ExcelService:
    """排行榜与趋势图表的 Excel 导出工具。"""

    @staticmethod
    def create_custom_rank_excel(
        items: list[RankBoardItem],
        *,
        title: str,
        sheet_name: str,
        show_daily_avg: bool,
        growth_label: str = "贡献增长",
    ) -> bytes:
        wb = Workbook()
        ws = wb.active
        assert ws is not None
        ws.title = sheet_name[:31] or "排行榜"

        headers: list[tuple[str, int]] = [
            ("当前序号", 12),
            ("军队ID", 14),
            ("军队名称", 28),
            ("总榜排名", 12),
            ("军队排名上升", 14),
            (growth_label, 18),
        ]
        if show_daily_avg:
            headers.append(("日均贡献", 16))
        headers.extend(
            [
                ("人均增长", 16),
                ("总贡献", 20),
                ("等级", 10),
                ("人数", 10),
                ("人数变化", 12),
            ]
        )

        # Row 1: 合并标题行
        ws.append([title])
        ws.merge_cells(start_row=1, start_column=1, end_row=1, end_column=len(headers))
        title_cell = ws.cell(row=1, column=1)
        title_cell.font = Font(size=14, bold=True, color="262421")
        title_cell.alignment = _CENTER
        title_cell.border = _BORDER
        ws.row_dimensions[1].height = 32

        # Row 2: 表头
        ws.append([h[0] for h in headers])
        for col_idx, (_, width) in enumerate(headers, start=1):
            ws.column_dimensions[get_column_letter(col_idx)].width = width
            cell = ws.cell(row=2, column=col_idx)
            cell.font = Font(bold=True, color="262421")
            cell.fill = _HEADER_FILL
            cell.alignment = _CENTER
            cell.border = _BORDER
        ws.row_dimensions[2].height = 24

        rank_change_col = 5
        for idx, item in enumerate(items, start=1):
            if item.is_new:
                rc_text = "NEW"
            elif item.rank_change is None:
                rc_text = "→ 0"
            elif item.rank_change > 0:
                rc_text = f"↑ {item.rank_change}"
            elif item.rank_change < 0:
                rc_text = f"↓ {abs(item.rank_change)}"
            else:
                rc_text = "→ 0"

            if item.members_change is None:
                mc_text = "-"
            elif item.members_change > 0:
                mc_text = f"+{item.members_change}"
            else:
                mc_text = str(item.members_change)

            row_vals: list[object] = [
                item.global_rank if item.global_rank is not None else idx,
                item.unionId,
                item.name,
                item.today_rank,
                rc_text,
                item.growth if item.growth is not None else "-",
            ]
            if show_daily_avg:
                row_vals.append(item.daily_avg if item.daily_avg is not None else "-")
            row_vals.extend(
                [
                    item.per_member_growth if item.per_member_growth is not None else "-",
                    item.total_contribution,
                    item.level,
                    item.members_num,
                    mc_text,
                ]
            )
            ws.append(row_vals)
            row_num = ws.max_row
            for col_idx in range(1, len(headers) + 1):
                c = ws.cell(row=row_num, column=col_idx)
                c.border = _BORDER
                c.alignment = _LEFT if col_idx == 3 else _CENTER

            rc_cell = ws.cell(row=row_num, column=rank_change_col)
            if "↑" in rc_text:
                rc_cell.font = Font(bold=True, color="0E7739")
            elif "↓" in rc_text:
                rc_cell.font = Font(bold=True, color="B5233F")
            elif rc_text == "NEW":
                rc_cell.font = Font(bold=True, color="0C58C7")

        return _to_bytes(wb)

    @staticmethod
    def create_chart_data_excel(
        chart_data: ChartDataResponse,
        data_type: ChartDataType,
        date_range: str,
    ) -> bytes:
        wb = Workbook()
        ws = wb.active
        assert ws is not None
        ws.title = "数据总览"

        headers = ["时间", *[ds.label for ds in chart_data.datasets]]
        ws.append([f"{date_range} 军队数据总览"])
        ws.merge_cells(start_row=1, start_column=1, end_row=1, end_column=max(1, len(headers)))
        t_cell = ws.cell(row=1, column=1)
        t_cell.font = Font(size=14, bold=True, color="262421")
        t_cell.alignment = _CENTER
        t_cell.border = _BORDER
        ws.row_dimensions[1].height = 30

        ws.append(headers)
        for col_idx in range(1, len(headers) + 1):
            ws.column_dimensions[get_column_letter(col_idx)].width = 18 if col_idx == 1 else 20
            c = ws.cell(row=2, column=col_idx)
            c.font = Font(bold=True)
            c.fill = _HEADER_FILL
            c.alignment = _CENTER
            c.border = _BORDER

        for row_idx, label in enumerate(chart_data.labels):
            vals: list[object] = [label]
            for ds in chart_data.datasets:
                v = ds.data[row_idx] if row_idx < len(ds.data) else None
                vals.append(v if v is not None else "N/A")
            ws.append(vals)
            r_num = ws.max_row
            for col_idx in range(1, len(headers) + 1):
                c = ws.cell(row=r_num, column=col_idx)
                c.alignment = _CENTER
                c.border = _BORDER

        if data_type == "growth" and chart_data.datasets:
            ws.append([])
            totals: list[object] = ["总增长量"]
            for ds in chart_data.datasets:
                totals.append(sum(v for v in ds.data if isinstance(v, (int, float))))
            ws.append(totals)
            r_num = ws.max_row
            for col_idx in range(1, len(headers) + 1):
                c = ws.cell(row=r_num, column=col_idx)
                c.font = Font(bold=True, color="0E7739")
                c.alignment = _CENTER
                c.border = _BORDER

        return _to_bytes(wb)
