/**
 * Bảng của trang thông tin. Bảng nằm trong khung cuộn ngang RIÊNG (`overflow-x-auto`), nên bảng rộng hơn màn hình chỉ cuộn trong khung,
 * cả trang không bị cuộn ngang. Khung là vùng có nhãn và focus được để người dùng bàn phím cuộn bằng phím mũi tên.
 * Cột đầu là tiêu đề hàng (`th scope="row"`), các ô số dùng font mono. `scrollHint`: dòng "Vuốt ngang để xem thêm" TĨNH, chỉ ở điện thoại (`md:hidden`).
 */
function InfoTable({
  label,
  columns,
  rows,
  scrollHint = false,
}: {
  label: string
  columns: string[]
  rows: string[][]
  scrollHint?: boolean
}) {
  return (
    <div className="flex flex-col gap-2">
      <div
        role="region"
        aria-label={label}
        tabIndex={0}
        className="scrollbar-soft overflow-x-auto overscroll-x-contain rounded-card border border-border-subtle focus-visible:-outline-offset-2"
      >
        <table className="w-full min-w-max border-collapse text-left text-body-sm">
          <thead className="bg-surface-sunken">
            <tr>
              {columns.map((column) => (
                <th
                  key={column}
                  scope="col"
                  className="px-4 py-3 text-overline whitespace-nowrap text-ink-muted uppercase"
                >
                  {column}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.join("|")} className="border-t border-border-subtle">
                {row.map((cell, index) =>
                  index === 0 ? (
                    <th key={index} scope="row" className="px-4 py-3 font-medium whitespace-nowrap text-ink">
                      {cell}
                    </th>
                  ) : (
                    <td key={index} className="px-4 py-3 font-mono whitespace-nowrap text-ink">
                      {cell}
                    </td>
                  ),
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {scrollHint ? <p className="text-caption text-ink-muted md:hidden">Vuốt ngang để xem thêm</p> : null}
    </div>
  )
}

export { InfoTable }
