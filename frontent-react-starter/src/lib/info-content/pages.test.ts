import { describe, expect, it } from "vitest"
import { INFO_PAGES, findInfoPage } from "@/lib/info-pages"
import { SIZE_CHART, type SizeChart } from "@/lib/size-chart"
import { FREE_SHIPPING_THRESHOLD, RETURN_WINDOW_DAYS, SHIPPING_FEE, STORE, type StorePolicies } from "@/lib/store-info"
import { plainText, type InfoBlock, type InfoPage } from "./model"
import { buildPrivacyPage } from "./privacy"
import { buildReturnsPage } from "./returns"
import { buildShippingPage } from "./shipping"
import { buildSizeGuidePage } from "./size-guide"

const NO_CONTACT = { phone: null, email: null }
const CONTACT = { phone: "0901 234 567", email: "hi@shop.vn" }
const EMPTY_RETURNS: StorePolicies["returns"] = { productConditions: null, shippingCostBearer: null, exclusions: [] }
const EMPTY_SHIPPING: StorePolicies["shipping"] = { deliveryArea: null, deliveryTimes: [], carrierName: null }
const EMPTY_PRIVACY: StorePolicies["privacy"] = {
  noSaleConfirmed: false,
  deletionPolicy: null,
  retentionPeriod: null,
  email: null,
}

/** Toàn bộ chữ của một khối, gồm cả ô bảng và chú thích hình. */
function blockText(block: InfoBlock): string {
  switch (block.type) {
    case "paragraph":
    case "note":
      return `${"title" in block ? block.title : ""} ${plainText(block.content)}`
    case "bullets":
      return block.items.map(plainText).join(" ")
    case "steps":
      return block.items.map((item) => `${item.title} ${plainText(item.content)}`).join(" ")
    case "table":
      return [block.label, ...block.columns, ...block.rows.flat()].join(" ")
    case "sizeFigure":
      return [block.label, ...block.points.map((point) => `${point.title} ${point.description}`)].join(" ")
    case "action":
      return block.label
  }
}

/** Toàn bộ chữ hiển thị của trang. */
function pageText(page: InfoPage): string {
  return [
    page.title,
    page.intro,
    ...page.sections.flatMap((item) => [item.heading ?? "", ...item.blocks.map(blockText)]),
    page.support ? `${page.support.title} ${plainText(page.support.content)}` : "",
  ].join(" ")
}

const headings = (page: InfoPage) => page.sections.map((item) => item.heading)
const blocksOf = (page: InfoPage, type: InfoBlock["type"]) =>
  page.sections.flatMap((item) => item.blocks).filter((block) => block.type === type)

describe("trang thông tin: dữ liệu thật đang cấu hình", () => {
  it("có đúng 4 trang; slug lạ hoặc thiếu trả null", () => {
    expect(Object.keys(INFO_PAGES).sort()).toEqual(["bao-mat", "doi-tra", "huong-dan-chon-size", "van-chuyen"])
    expect(findInfoPage("khong-co-trang-nay")).toBeNull()
    expect(findInfoPage(undefined)).toBeNull()
  })

  it.each(Object.values(INFO_PAGES))("$slug không chứa chữ chờ hay ghi chú thiết kế", (page) => {
    const text = pageText(page)
    for (const phrase of ["[ĐIỀN", "ĐIỀN:", "Số liệu mẫu", "Bản nháp", "đang được cập nhật", "Mẫu"]) {
      expect(text).not.toContain(phrase)
    }
  })

  it.each(Object.values(INFO_PAGES))("$slug có ngày cập nhật cố định dạng YYYY-MM-DD", (page) => {
    expect(page.updatedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/)
  })

  it("không trang nào hứa giao nhanh, hỗ trợ 24/7, hoàn tiền tự động hay xóa dữ liệu", () => {
    const text = Object.values(INFO_PAGES).map(pageText).join(" ").toLowerCase()
    for (const phrase of [
      "giao nhanh",
      "24/7",
      "hoàn tiền tự động",
      "tự động hoàn",
      "sẽ xóa",
      "sẽ xoá",
      "xóa dữ liệu",
      "xoá dữ liệu",
    ]) {
      expect(text).not.toContain(phrase)
    }
  })

  it("bảng size áo đang bật (verified = true): đúng số theo thiết kế, có gợi ý vuốt ngang", () => {
    expect(SIZE_CHART.verified).toBe(true)
    const tables = blocksOf(INFO_PAGES["huong-dan-chon-size"], "table")
    expect(tables).toEqual([
      {
        type: "table",
        label: "Bảng size áo",
        columns: ["Size", "Ngực", "Eo", "Dài áo", "Cân nặng gợi ý"],
        rows: [
          ["S", "88–92 cm", "72–76 cm", "66 cm", "50–58 kg"],
          ["M", "92–96 cm", "76–80 cm", "68 cm", "58–66 kg"],
          ["L", "96–100 cm", "80–84 cm", "70 cm", "66–74 kg"],
          ["XL", "100–104 cm", "84–88 cm", "72 cm", "74–82 kg"],
        ],
        scrollHint: true,
      },
    ])
  })

  it("trang vận chuyển và đổi trả dùng đúng hằng số đang cấu hình", () => {
    const shipping = pageText(INFO_PAGES["van-chuyen"])
    expect(shipping).toContain(`${FREE_SHIPPING_THRESHOLD.toLocaleString("vi-VN")}₫`)
    expect(shipping).toContain(`${SHIPPING_FEE.toLocaleString("vi-VN")}₫`)
    expect(pageText(INFO_PAGES["doi-tra"])).toContain(`trong ${RETURN_WINDOW_DAYS} ngày kể từ ngày nhận hàng`)
  })

  it("có liên hệ: ba trang hiện Cần hỗ trợ?, trang bảo mật hiện liên hệ quyền riêng tư bằng email", () => {
    for (const slug of ["doi-tra", "van-chuyen", "huong-dan-chon-size"] as const) {
      expect(plainText(INFO_PAGES[slug].support!.content)).toBe("Liên hệ 0963688918 hoặc manhtuanlx2005@gmail.com.")
    }
    expect(INFO_PAGES["bao-mat"].support?.title).toBe("Liên hệ về quyền riêng tư")
    expect(plainText(INFO_PAGES["bao-mat"].support!.content)).toBe(
      "Gửi yêu cầu về dữ liệu cá nhân tới manhtuanlx2005@gmail.com.",
    )
  })

  it("dữ liệu chủ shop được chép nguyên văn", () => {
    const address = "so nha 5a 236/17/18 Khuong Dinh, Phuong Ha Dinh , Ha Noi"
    expect(STORE.contact).toEqual({
      phone: "0963688918",
      email: "manhtuanlx2005@gmail.com",
      address,
      hours: "08:00 - 21:00, hằng ngày",
    })
    expect(STORE.stores).toEqual([
      {
        name: "MONO STUDIO",
        address,
        phone: "0963688918",
        hours: "08:00 - 21:00",
        mapUrl: "https://maps.app.goo.gl/mzN5SCgdzmdWyCvF8",
      },
    ])
  })
})

describe("vận chuyển", () => {
  const build = (shipping = EMPTY_SHIPPING) =>
    buildShippingPage({ fee: 30_000, freeThreshold: 500_000, shipping, contact: NO_CONTACT })

  it("lấy phí và ngưỡng từ tham số (không gõ cứng)", () => {
    const text = pageText(
      buildShippingPage({ fee: 25_000, freeThreshold: 700_000, shipping: EMPTY_SHIPPING, contact: NO_CONTACT }),
    )
    expect(text).toContain("25.000₫")
    expect(text).toContain("700.000₫")
    expect(text).not.toContain("30.000₫")
    expect(text).not.toContain("500.000₫")
  })

  it("bảng phí hai dòng, không có gợi ý vuốt ngang", () => {
    const [table] = blocksOf(build(), "table")
    expect(table).toEqual({
      type: "table",
      label: "Bảng phí vận chuyển",
      columns: ["Tổng tiền hàng", "Phí vận chuyển"],
      rows: [
        ["Dưới 500.000₫", "30.000₫"],
        ["Từ 500.000₫", "Miễn phí"],
      ],
    })
  })

  it("chưa cấu hình: ẩn 'Thời gian giao hàng dự kiến' và 'Khu vực giao hàng'", () => {
    expect(headings(build())).toEqual(["Phí vận chuyển", "Theo dõi đơn hàng"])
  })

  it("có cấu hình: hiện hai mục đó; dòng thiếu dữ liệu bị bỏ", () => {
    const page = build({
      deliveryArea: "Toàn quốc.",
      deliveryTimes: [
        { area: "Nội thành", time: "1–2 ngày" },
        { area: "", time: "3 ngày" },
      ],
      carrierName: null,
    })
    expect(headings(page)).toEqual([
      "Phí vận chuyển",
      "Theo dõi đơn hàng",
      "Thời gian giao hàng dự kiến",
      "Khu vực giao hàng",
    ])
    expect(blocksOf(page, "table")[1]).toMatchObject({ rows: [["Nội thành", "1–2 ngày"]] })
    expect(pageText(page)).toContain("Toàn quốc.")
  })

  it("có liên kết Đơn hàng của tôi", () => {
    expect(JSON.stringify(build())).toContain('"to":"/tai-khoan/don-hang"')
  })
})

describe("đổi trả", () => {
  const build = (returns = EMPTY_RETURNS, contact: { phone: string | null; email: string | null } = NO_CONTACT) =>
    buildReturnsPage({ windowDays: 30, returns, contact })
  const stepTitles = (page: InfoPage) =>
    blocksOf(page, "steps").flatMap((block) => (block.type === "steps" ? block.items.map((item) => item.title) : []))

  it("chưa cấu hình: chỉ hai bước (thời hạn, liên hệ), không có mục trường hợp không áp dụng", () => {
    const page = build()
    expect(stepTitles(page)).toEqual(["Thời hạn đổi trả", "Liên hệ cửa hàng"])
    expect(headings(page)).toEqual([undefined])
  })

  it("đủ cấu hình: bốn bước đúng thứ tự thiết kế + mục trường hợp không áp dụng", () => {
    const page = build({
      productConditions: "Sản phẩm còn nguyên tem mác.",
      shippingCostBearer: "Khách chịu phí đổi size.",
      exclusions: ["Đồ lót.", " "],
    })
    expect(stepTitles(page)).toEqual([
      "Thời hạn đổi trả",
      "Điều kiện sản phẩm",
      "Liên hệ cửa hàng",
      "Chi phí vận chuyển đổi trả",
    ])
    expect(headings(page)).toEqual([undefined, "Các trường hợp không áp dụng"])
    expect(blocksOf(page, "bullets")).toEqual([{ type: "bullets", items: [["Đồ lót."]] }])
  })

  it("số ngày lấy từ tham số", () => {
    expect(pageText(buildReturnsPage({ windowDays: 14, returns: EMPTY_RETURNS, contact: NO_CONTACT }))).toContain(
      "trong 14 ngày kể từ ngày nhận hàng",
    )
  })

  it("nói rõ xử lý thủ công qua liên hệ; không có kênh thì giữ câu chung", () => {
    const text = pageText(build())
    expect(text).toContain("Liên hệ cửa hàng, nêu mã đơn hàng và lý do đổi trả.")
    expect(text).toContain("Việc đổi trả hiện được xử lý trực tiếp qua liên hệ với cửa hàng.")
  })

  it("có kênh liên hệ: bước 03 nêu SĐT/email và hiện khối Cần hỗ trợ?", () => {
    const page = build(EMPTY_RETURNS, CONTACT)
    expect(pageText(page)).toContain("Liên hệ qua 0901 234 567 hoặc hi@shop.vn, nêu mã đơn hàng và lý do đổi trả.")
    expect(page.support?.title).toBe("Cần hỗ trợ?")
  })
})

describe("hướng dẫn chọn size", () => {
  const chart = (overrides: Partial<SizeChart> = {}): SizeChart => ({ ...SIZE_CHART, ...overrides })

  it("verified = false: không bảng, câu mở đầu không nhắc bảng, vẫn có Cách tự đo + nút Xem sản phẩm", () => {
    const page = buildSizeGuidePage({ chart: chart({ verified: false }), contact: NO_CONTACT })
    expect(headings(page)).toEqual(["Cách tự đo"])
    expect(page.intro).not.toContain("bảng size")
    expect(blocksOf(page, "sizeFigure")).toHaveLength(1)
    expect(blocksOf(page, "action")).toEqual([{ type: "action", label: "Xem sản phẩm", to: "/products" }])
  })

  it("verified = true: hiện 'Bảng size áo' có gợi ý vuốt ngang, đứng trước Cách tự đo", () => {
    const page = buildSizeGuidePage({ chart: chart({ verified: true }), contact: NO_CONTACT })
    expect(headings(page)).toEqual(["Bảng size áo", "Cách tự đo"])
    expect(blocksOf(page, "table")[0]).toMatchObject({
      label: "Bảng size áo",
      columns: ["Size", "Ngực", "Eo", "Dài áo", "Cân nặng gợi ý"],
      scrollHint: true,
    })
  })

  it("mỗi nhóm của bảng size là một mục riêng (để thêm bảng quần sau này)", () => {
    const page = buildSizeGuidePage({
      chart: chart({
        verified: true,
        groups: [...SIZE_CHART.groups, { id: "quan", title: "Bảng size quần", columns: ["Size"], rows: [["29"]] }],
      }),
      contact: NO_CONTACT,
    })
    expect(headings(page)).toEqual(["Bảng size áo", "Bảng size quần", "Cách tự đo"])
  })

  it("câu sai số chỉ hiện khi có tolerance", () => {
    const without = buildSizeGuidePage({ chart: chart({ tolerance: null }), contact: NO_CONTACT })
    const withIt = buildSizeGuidePage({
      chart: chart({ tolerance: "Số đo có thể chênh lệch 1–2 cm." }),
      contact: NO_CONTACT,
    })
    expect(pageText(without)).not.toContain("chênh lệch")
    expect(pageText(withIt)).toContain("Số đo có thể chênh lệch 1–2 cm.")
  })

  it("ba điểm đo A/B/C theo thiết kế", () => {
    const [figure] = blocksOf(buildSizeGuidePage({ chart: chart(), contact: NO_CONTACT }), "sizeFigure")
    expect(figure.type === "sizeFigure" && figure.points.map((point) => `${point.key}:${point.title}`)).toEqual([
      "A:Ngực",
      "B:Eo",
      "C:Dài áo",
    ])
  })
})

describe("bảo mật", () => {
  const build = (privacy = EMPTY_PRIVACY, carrierName: string | null = null, email: string | null = null) =>
    buildPrivacyPage({ privacy, carrierName, contact: { email } })

  it("chưa xác nhận: không câu 'không bán', không câu xóa, không mục thời gian lưu trữ, không khối liên hệ", () => {
    const page = build()
    const text = pageText(page)
    expect(text).not.toContain("không bán")
    expect(text).not.toMatch(/xóa|xoá/i)
    expect(headings(page)).toEqual([
      "Thông tin chúng tôi thu thập",
      "Mục đích sử dụng",
      "Bên nhận dữ liệu để vận hành",
      "Cookie",
      "Quyền của bạn",
    ])
    expect(page.support).toBeNull()
    expect(text).not.toContain("Đơn vị vận chuyển")
  })

  it("đủ xác nhận: hiện khối Cam kết, câu xóa, thời gian lưu trữ, đơn vị vận chuyển", () => {
    const page = build(
      { noSaleConfirmed: true, deletionPolicy: "Câu xóa của chủ shop.", retentionPeriod: "Lưu 5 năm.", email: null },
      "GHN",
    )
    const text = pageText(page)
    expect(blocksOf(page, "note")).toEqual([
      { type: "note", title: "Cam kết", content: ["Chúng tôi không bán dữ liệu cá nhân của bạn."] },
    ])
    expect(text).toContain("Câu xóa của chủ shop.")
    expect(headings(page)).toContain("Thời gian lưu trữ")
    expect(text).toContain("Đơn vị vận chuyển: GHN.")
  })

  it("khối liên hệ quyền riêng tư: ưu tiên privacy.email, không có thì dùng contact.email", () => {
    expect(plainText(build(EMPTY_PRIVACY, null, "shop@x.vn").support!.content)).toBe(
      "Gửi yêu cầu về dữ liệu cá nhân tới shop@x.vn.",
    )
    expect(plainText(build({ ...EMPTY_PRIVACY, email: "privacy@x.vn" }, null, "shop@x.vn").support!.content)).toBe(
      "Gửi yêu cầu về dữ liệu cá nhân tới privacy@x.vn.",
    )
  })
})
