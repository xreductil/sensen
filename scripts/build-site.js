const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const ROOT = path.join(__dirname, "..");
const OUT_DIR = path.join(ROOT, "site");
const IMAGE_DATA_DIR = path.join(ROOT, "data", "images");
const IMAGE_MAP_FILE = path.join(IMAGE_DATA_DIR, "image-map.json");
const CRAWL_FILE = path.join(ROOT, ".firecrawl", "sensen-full-crawl.json");
const FALLBACK_FILE = path.join(ROOT, "data", "crawl", "crawl-results.json");
const WP_FILES = [
  path.join(ROOT, ".firecrawl", "wp-pages.json"),
  path.join(ROOT, ".firecrawl", "wp-posts.json"),
  path.join(ROOT, ".firecrawl", "wp-posts-2.json"),
  path.join(ROOT, ".firecrawl", "wp-portfolio.json"),
];
const WORDPRESS_EXPORT_FILES = [
  path.join(ROOT, "data", "wordpress", "WordPress.2026-08-09.xml"),
  path.join(ROOT, "data", "wordpress", "WordPress.2026-08-09 (2).xml"),
];
const MISSING_URLS_FILE = path.join(ROOT, ".firecrawl", "missing-urls.txt");
const SITE_CSS_URL = "/assets/site.css?v=20261215-mixed-gift";
const STOREFRONT_PRODUCTS_SCRIPT_URL = "/assets/storefront-products.js?v=20261215-price-label-clean-1";
const PRODUCT_DETAIL_SCRIPT_URL = "/assets/product-detail-purchase.js?v=20261215-boston-merge-1";
const BOSTON_PRODUCT_DETAIL_SCRIPT_URL = "/assets/product-detail-purchase.js?v=20261215-boston-gift-flavors-1";
const BOSTON_FLAVOR_PRODUCT_IDS = new Set([
  "top-house-boston-classic",
  "top-house-pa1-boston-gift", "top-house-pa2-boston-gift",
  "top-house-pa3-boston-gift", "top-house-pa4-boston-gift",
]);
const isBostonFlavorProductPath = localPath => [...BOSTON_FLAVOR_PRODUCT_IDS].some(id => localPath.includes(`/${id}`));
const PICKUP_DATE_CALENDAR_SCRIPT_URL = "/assets/pickup-date-calendar.js?v=20261225-colors-2";
const CART_DRAWER_SCRIPT_URL = "/assets/cart-drawer.js?v=20261225-pickup-calendar-1";
const CHECKOUT_SCRIPT_URL = "/assets/checkout-page.js?v=20261225-pickup-calendar-1";
const CHECKOUT_CSS_URL = "/assets/checkout.css?v=20261217-order-review-1";
const HOME_NEWS_SCRIPT_URL = "/assets/home-news.js?v=20260912-home-news-thumbnails-2";
const EXTRA_MARKDOWN_PAGES = [
  ["https://www.sensen.com.tw/latest-news/森森吐司/", "latest-detail-1.md"],
  ["https://www.sensen.com.tw/latest-news/歐包系列/", "latest-detail-2.md"],
  ["https://www.sensen.com.tw/new-arrival/草莓甜心-3/", "latest-detail-3.md"],
  ["https://www.sensen.com.tw/new-arrival/bebuilder-1845/", "latest-detail-4.md"],
  ["https://www.sensen.com.tw/latest-news/2025母親節蛋糕預購開跑/", "latest-detail-5.md"],
  ["https://www.sensen.com.tw/latest-news/2024新春禮盒/", "latest-detail-6.md"],
  ["https://www.sensen.com.tw/latest-news/餐盒menu/", "latest-detail-7.md"],
  ["https://www.sensen.com.tw/new-arrival/西點禮盒/", "latest-detail-8.md"],
  ["https://www.sensen.com.tw/latest-news/2023中秋dm/", "latest-detail-9.md"],
  ["https://www.sensen.com.tw/latest-news/bebuilder-1930/", "latest-detail-10.md"],
  ["https://www.sensen.com.tw/latest-news/2024母親節蛋糕/", "latest-detail-11.md"],
];
const SOURCE_ORIGIN = "https://www.sensen.com.tw";
const SOCIAL_IMAGE_URL = `${SOURCE_ORIGIN}/images/logo.webp`;
const SITEMAP_EXCLUDED_PATHS = new Set([
  "/404-error",
  "/product-item/123",
  "/product-item/_template",
  "/product-item/codex-excel-test",
  "/product-item/rose-salt-assorted-egg-yolk-gift",
  "/product-item/rose-salt-red-bean-egg-yolk-gift",
  "/product-item/rose-salt-taro-egg-yolk-gift",
  "/product-item/rose-salt-matcha-egg-yolk-gift",
  "/product-item/rose-salt-date-egg-yolk-gift",
  "/product-item/伴手禮新品圖片-05",
  "/product-item/法式蝴蝶酥-1657",
  "/product-item/綜合綠豆椪禮盒",
  "/product-item/蛋黃綠豆椪禮盒-mu5bhpph",
  "/latest-news/2022父親節蛋糕",
  "/latest-news/2023春節伴手禮",
  "/latest-news/2023父親節蛋糕",
  "/latest-news/2024中秋禮盒",
  "/latest-news/2025中秋月餅",
  "/latest-news/2025母親節蛋糕預購開跑",
  "/latest-news/bebuilder-2073",
  "/latest-news/新富店專屬優惠",
  "/latest-news/歐包系列",
  "/latest-news/🍍鳳梨來了🍍",
  "/product-item/伴手禮新品圖片-02",
  "/product-item/伴手禮新品圖片-03",
  "/product-item/伴手禮新品圖片-04",
]);
const ROBOTS_TXT = `User-agent: *
Allow: /
Disallow: /admin/
Disallow: /customer/
Disallow: /checkout/
Disallow: /orders/
Disallow: /cart/
Disallow: /api/
Disallow: /standalone-home.html
Disallow: /404-error/

Sitemap: ${SOURCE_ORIGIN}/sitemap.xml
`;
const RETIRED_CONTENT_PATHS = new Set([
  "/cart",
  "/頂家彌月/商品/top-house-boston-new",
  "/product-item/codex-excel-test",
  "/product-item/rose-salt-assorted-egg-yolk-gift",
  "/product-item/rose-salt-red-bean-egg-yolk-gift",
  "/product-item/rose-salt-taro-egg-yolk-gift",
  "/product-item/rose-salt-matcha-egg-yolk-gift",
  "/product-item/rose-salt-date-egg-yolk-gift",
  "/product-item/伴手禮新品圖片-05",
  "/product-item/法式蝴蝶酥-1657",
  "/product-item/綜合綠豆椪禮盒",
  "/product-item/蛋黃綠豆椪禮盒-mu5bhpph",
  "/latest-news/2022父親節蛋糕",
  "/latest-news/2023春節伴手禮",
  "/latest-news/2023父親節蛋糕",
  "/latest-news/2024中秋禮盒",
  "/latest-news/2025中秋月餅",
  "/latest-news/2025母親節蛋糕預購開跑",
  "/latest-news/bebuilder-2073",
  "/latest-news/新富店專屬優惠",
  "/latest-news/歐包系列",
  "/latest-news/🍍鳳梨來了🍍",
  "/精緻外燴-355",
  "/product-item/123",
  "/author/admin",
  "/森森咖啡",
  "/slide-types/index-slider",
  "/產品介紹/page/2",
  "/產品介紹/page/3",
  "/產品介紹/生日蛋糕-下方有dm供下載-264/page/2",
  "/latest-news/²⁰²¹-𝐅𝐚𝐭𝐡𝐞𝐫𝐬-𝐃𝐚𝐲✨-2",
  "/latest-news/父親節蛋糕預購開跑囉-2",
  "/latest-news/吉祥桂圓糕-2",
  "/latest-news/肉鬆餅-2",
  "/latest-news/彌月試吃品項-2",
  "/new-arrival/多佳米拉-2",
  "/new-arrival/芒果奶露麵包-2",
  "/new-arrival/草莓甜心-2",
  "/latest-news/📣澄和店週年慶📣",
  "/latest-news/2019頂家彌月目錄",
  "/latest-news/2021母親節蛋糕",
  "/latest-news/2022中秋dm",
  "/latest-news/2023中秋dm",
  "/latest-news/2023母親節蛋糕",
  "/latest-news/2024母親節蛋糕",
  "/latest-news/2024新春禮盒",
  "/latest-news/88節蛋糕預購開跑",
  "/latest-news/中秋dm出爐囉",
  "/latest-news/今年的森森芒果季開始囉-3",
  "/latest-news/文龍年中慶",
  "/latest-news/文龍初秋賞",
  "/latest-news/生日蛋糕卷",
  "/latest-news/肉鬆餅禮盒",
  "/latest-news/芋見幸福",
  "/latest-news/波蘿蛋黃酥-2",
  "/latest-news/春節禮盒預購開跑囉",
  "/latest-news/草莓大福禮盒",
  "/latest-news/頂家彌月🔥人氣波士頓派🔥",
  "/latest-news/森森吐司",
  "/latest-news/新富店開幕慶",
  "/latest-news/澄和店優惠",
  "/latest-news/餐盒",
  "/latest-news/餐盒menu",
  "/latest-news/歡慶新富店開幕",
  "/latest-news/bebuilder-1930",
  "/new-arrival/布丁燒",
  "/new-arrival/栗子蒙布朗-mont-blanc",
  "/new-arrival/森森蝴蝶酥",
  "/new-arrival/新品上市",
  "/new-arrival/新品上市-2",
  "/new-arrival/蝴蝶酥",
  "/new-arrival/優荔-lichi",
  "/new-arrival/new-杏仁千層酥-new",
  // Legacy crawler-derived archive and pagination pages requested for removal.
  "/latest-news/2022母親節蛋糕-2",
  "/product-types/伴手禮",
  "/product-types/冰淇淋蛋糕",
  "/product-types/所有蛋糕",
  "/product-types/所有蛋糕/page/2",
  "/product-types/所有蛋糕/page/3",
  "/product-types/生日蛋糕",
  "/product-types/生日蛋糕/page/2",
  "/product-types/造形蛋糕",
  "/產品介紹/page/4",
  "/author/mon",
  "/category/latest-news",
  "/category/latest-news/page/2",
  "/category/latest-news/page/3",
  "/category/latest-news/page/4",
  "/category/latest-news/page/5",
  "/category/latest-news/page/6",
  "/category/latest-news/page/7",
  "/category/latest-news/page/8",
  "/category/latest-news/page/9",
  "/category/latest-news/page/10",
  "/category/latest-news/page/11",
  "/category/latest-news/page/12",
  "/category/new-arrival",
  "/category/new-arrival/page/2",
  "/category/new-arrival/page/3",
  "/category/new-arrival/page/4",
  "/category/new-arrival/page/5",
  "/category/season-only",
  "/category/season-only/page/2",
  "/category/season-only/page/3",
  "/category/sensen-coffee",
  "/tag/好康",
  "/tag/新品",
  "/season-only/今年的森森芒果季開始囉",
  "/season-only/今年的森森芒果季開始囉-2",
  "/season-only/草莓芙蓮蛋糕盒",
  // 90 orphaned latest-news pages and 22 orphaned new-arrival pages.
  "/latest-news/【2019moon-cake】",
  "/latest-news/🍍🍍🍍鳳梨來了🍍🍍🍍",
  "/latest-news/🍓🍓🍓黃金草莓捲🍓🍓🍓",
  "/latest-news/🍓草莓蛋糕罐子🍓",
  "/latest-news/🍹森森全新飲品上市🍹",
  "/latest-news/🎀2019母親節蛋糕🎀預購開跑囉",
  "/latest-news/🎉春節伴手禮系列🎉",
  "/latest-news/💐明天就是母親節了💐",
  "/latest-news/100元生日蛋糕抵用卷",
  "/latest-news/11月份的好康大放送將於10號開始舉行囉",
  "/latest-news/11月份的好康大放送熱烈進行中",
  "/latest-news/1460",
  "/latest-news/1489",
  "/latest-news/1522",
  "/latest-news/1577",
  "/latest-news/2019中秋目錄即將出爐",
  "/latest-news/2019母親節蛋糕預告",
  "/latest-news/2019頂家彌月新目錄",
  "/latest-news/2019聖誕新品",
  "/latest-news/2020中秋禮盒",
  "/latest-news/2020父親節",
  "/latest-news/2020母親節蛋糕",
  "/latest-news/²⁰²¹-𝐅𝐚𝐭𝐡𝐞𝐫𝐬-𝐃𝐚𝐲✨",
  "/latest-news/2021中秋dm",
  "/latest-news/2021父親節蛋糕",
  "/latest-news/2022母親節蛋糕",
  "/latest-news/2022新春禮盒",
  "/latest-news/88節快樂",
  "/latest-news/土鳳梨酥禮盒",
  "/latest-news/中秋月圓",
  "/latest-news/中秋預購開跑",
  "/latest-news/丹麥波羅",
  "/latest-news/五倍券優惠",
  "/latest-news/文龍周年慶",
  "/latest-news/文龍週年慶",
  "/latest-news/文龍感恩季",
  "/latest-news/父愛",
  "/latest-news/父親節蛋糕預購",
  "/latest-news/父親節蛋糕預購開跑囉",
  "/latest-news/布丁燒禮盒",
  "/latest-news/生吐司",
  "/latest-news/仲夏88折",
  "/latest-news/吉祥桂圓糕",
  "/latest-news/肉鬆餅",
  "/latest-news/初夏賞",
  "/latest-news/芋頭蛋糕罐",
  "/latest-news/咖啡買一送一",
  "/latest-news/果乾塔",
  "/latest-news/法式經典檸檬塔",
  "/latest-news/法式蝴蝶酥",
  "/latest-news/波蘿蛋黃酥",
  "/latest-news/春節日式大福禮盒",
  "/latest-news/春節限定-如意發糕",
  "/latest-news/春節禮盒-買10送1",
  "/latest-news/活力陽光三明治",
  "/latest-news/重要公告",
  "/latest-news/振興券專屬優惠",
  "/latest-news/桂圓糕",
  "/latest-news/㊙情人節限定㊙",
  "/latest-news/草莓芙蓮蛋糕盒-2",
  "/latest-news/草莓芙蓮蛋糕盒-3",
  "/latest-news/草莓蛋糕盒開賣",
  "/latest-news/草莓蛋糕盒熱銷中🔥🔥🔥",
  "/latest-news/草莓藏心－季節限定",
  "/latest-news/頂家彌月油飯",
  "/latest-news/頂家彌月試吃",
  "/latest-news/森森日式烤年糕",
  "/latest-news/森森春節伴手禮預購中",
  "/latest-news/森森特調",
  "/latest-news/森森草莓季",
  "/latest-news/森森感恩季part2",
  "/latest-news/森森vip集點卡",
  "/latest-news/週三新富優惠日",
  "/latest-news/陽光三明治",
  "/latest-news/新春禮盒",
  "/latest-news/新富仲夏賞",
  "/latest-news/預購活動",
  "/latest-news/實聯制登記",
  "/latest-news/瑪格麗特",
  "/latest-news/維也納麵包",
  "/latest-news/聚財金元寶",
  "/latest-news/慶新年",
  "/latest-news/摩登媽咪",
  "/latest-news/摯愛森林",
  "/latest-news/澄和初夏賞",
  "/latest-news/澄和感恩季",
  "/latest-news/澄和慶新年",
  "/latest-news/蝴蝶酥宅配訂購",
  "/latest-news/彌月試吃品項",
  "/latest-news/職人手感",
  "/new-arrival/🍫義式巧克🍫",
  "/new-arrival/🎉蛋糕罐子-新發售🎉",
  "/new-arrival/3吋草莓塔",
  "/new-arrival/日式烤年糕",
  "/new-arrival/白葡萄",
  "/new-arrival/多佳米拉",
  "/new-arrival/芒果仙境",
  "/new-arrival/芒果奶酪",
  "/new-arrival/芒果奶露麵包",
  "/new-arrival/芒果季即將開始囉",
  "/new-arrival/芒果蛋糕盒",
  "/new-arrival/芒果輕乳酪",
  "/new-arrival/芒果慕斯",
  "/new-arrival/法式核桃",
  "/new-arrival/洛神花小吐司",
  "/new-arrival/香芒泡芙",
  "/new-arrival/草莓甜心",
  "/new-arrival/新品上市✨肉鬆球✨",
  "/new-arrival/新品上市✨蔥酥熱狗✨",
  "/new-arrival/聖誕草莓泡芙",
  "/new-arrival/葡萄圓舞曲",
  "/new-arrival/戀戀草莓季",
]);
// These IDs are legacy/test records that were intentionally deleted or merged
// in D1. Do not recreate their static detail pages from older local exports.
const RETIRED_PRODUCT_IDS = new Set([
  "top-house-boston-new",
  "codex-excel-test",
  "rose-salt-assorted-egg-yolk-gift",
  "rose-salt-date-egg-yolk-gift",
  "rose-salt-matcha-egg-yolk-gift",
  "rose-salt-red-bean-egg-yolk-gift",
  "rose-salt-taro-egg-yolk-gift",
  "new-souvenir-image-05",
  "souvenir-palmier",
  "綜合綠豆椪禮盒",
  "蛋黃綠豆椪禮盒-mu5bhpph",
]);
for (const index of [1, 9, 10]) {
  RETIRED_CONTENT_PATHS.add(`/product-item/伴手禮新品圖片-${String(index).padStart(2, "0")}`);
}
const RETIRED_SOUVENIR_IMAGE_FILES = [
  "S__293707786.jpg",
  "S__294150156_0.jpg",
  "S__294150157_0.jpg",
];
const HOME_SLIDES = [
  ["/images/image-photo-2.webp", "SenSen Bakery seasonal products"],
  ["/images/image-photo-1.webp", "SenSen Bakery store information"],
  ["/images/image-photo-5.webp", "SenSen Bakery announcement"],
];

const BIRTHDAY_CAKE_PATH = "/產品介紹/生日蛋糕-下方有dm供下載-264";
const TEA_PARTY_PATH = "/茶會點心-tea-party";
const ONLINE_TEA_PARTY_PATH = "/產品介紹/點心餐盒";
const BOSTON_PIE_PATH = "/頂家彌月/波士頓派系列";
const COUNTRY_CHEESE_PATH = "/頂家彌月/香村乳酪禮盒";
const COUNTRY_CHEESE_GIFTS = [
  ["country-cheese-l1.png", "L1", "6吋檸檬老奶奶x1、小檸檬x1、KT貓蛋糕x1、手工餅乾x1、草莓大理石x1", 660, "top-house-l1-country-cheese"],
  ["country-cheese-l2.jpg", "L2", "6吋比利時巧克力x1、紫羅蘭x1、油飯8兩x1、紅蛋x2", 753, "top-house-l2-country-cheese"],
  ["country-cheese-l3.png", "L3", "8吋烤布蕾x1、手工餅乾x1、熊大x1、小檸檬x1、油飯8兩x1、紅蛋x2", 625, "top-house-l3-country-cheese"],
];
const COUNTRY_CHEESE_STYLES = [
  ["cheese.jpg", "波士頓派禮盒"],
  ["single-piece.jpg", "單條禮盒"],
  ["little-bear.jpg", "小熊禮盒"],
  ["big-bear.jpg", "大熊禮盒"],
];

const ROUND_PIE_PATH = "/頂家彌月/圓圓派-744";
const ROUND_PIE_PRODUCTS = [
  ["K1 烤布蕾", "k2.png", 380, "top-house-k1-creme-brulee"],
  ["K2 開心果雲石", "k2-copy.png", 380, "top-house-k2-pistachio-marble"],
  ["K3 重乳酪(草莓/藍莓)", "k3-2.png", 380, "top-house-k3-cheesecake"],
  ["K4 輕乳酪", "light-cheese.png", 355, "top-house-k4-light-cheesecake"],
  ["K5 比利時巧克力", "k3.png", 355, "top-house-k5-belgian-chocolate"],
  ["K6 檸檬老奶奶", "k4.png", 355, "top-house-k6-lemon-cheesecake"],
];

const LONG_CAKE_PATH = "/頂家彌月/彌月長條蛋糕";
const ONLINE_LONG_CAKE_PATH = "/產品介紹/長條蛋糕";
const PAIRING_PATH = "/頂家彌月/搭配單品";
const THANK_YOU_CARD_PATH = "/頂家彌月/彌月謝卡";
const TOP_HOUSE_PRODUCT_PATH_PREFIX = "/頂家彌月/商品";

const LONG_CAKE_HOT_PRODUCTS = [
  ["日式千層", "japanese-layer-cake.png", 288, "top-house-a11-japanese-layer"],
  ["桂花烏龍甜心", "osmanthus-oolong-cake.png", 288, "top-house-a12-osmanthus-oolong"],
  ["摩卡巧克力", "a5.png", 288, "top-house-a9-mocha-chocolate"],
  ["伯爵甜心捲", "a6.png", 288, "top-house-a8-earl-grey-roll"],
  ["左岸咖啡捲", "a7.png", 288, "top-house-a6-left-bank-coffee-roll"],
];
const LONG_CAKE_MARBLE_PRODUCTS = [
  ["草莓大理石", "strawberry-marble.png", 198, "top-house-a1-strawberry-marble"],
  ["藍莓天使", "blueberry-angel.png", 198, "top-house-a3-blueberry-angel"],
  ["經典巧克力", "classic-chocolate.png", 198, "top-house-a5-classic-chocolate"],
  ["檸檬之戀", "lemon-love.png", 198, "top-house-a4-lemon-love"],
  ["蜂蜜蛋糕", "a14.jpg", 198, "top-house-a2-honey-cake"],
];
const LONG_CAKE_NAPOLEON_PRODUCTS = [
  ["香草拿破崙派", "f1-1.png", 288, "top-house-a7-vanilla-napoleon"],
  ["巧克力拿破崙派", "f2.png", 288, "top-house-a7-chocolate-napoleon"],
];

const TOP_HOUSE_CARD_DETAILS = new Map([
  ["top-house-boston-classic", { title: "波士頓派", description: "9吋鮮奶派｜經典 P2 草莓、P3 藍莓、P4 香草；新品 P5 焦糖、P6 雙倍可可、P7 檸檬", cardDescription: "", originalPrice: 520, priceLabel: "NT$520～600" }],
  ["top-house-pa1-boston-gift", { title: "PA1 波士頓派禮盒", description: "9吋波士頓派（經典口味）x1、油飯8兩x1、紅蛋x2", originalPrice: 635 }],
  ["top-house-pa2-boston-gift", { title: "PA2 波士頓派禮盒", description: "9吋波士頓派（經典口味）x1、小檸檬x1、KT蛋糕x1、手工餅乾x1", originalPrice: 690 }],
  ["top-house-pa3-boston-gift", { title: "PA3 波士頓派禮盒", description: "9吋波士頓派（經典口味）x1、草莓大福x3", originalPrice: 685 }],
  ["top-house-pa4-boston-gift", { title: "PA4 波士頓派禮盒", description: "9吋波士頓派（經典口味）x1、草莓大理石x1", originalPrice: 880 }],
  ["top-house-c1-big-bear", { title: "C1 大熊禮盒", description: "草莓大福x1、經典巧克力x1、油飯8兩x1、紅蛋x2", originalPrice: 835 }],
  ["top-house-c2-big-bear", { title: "C2 大熊禮盒", description: "草莓大理石x1、鈕釦牛軋餅x1、珍珠脆糖小泡芙x1、達克瓦茲x3", originalPrice: 670 }],
  ["top-house-c3-big-bear", { title: "C3 大熊禮盒", description: "9吋烤布蕾x1、油飯8兩x1、紅蛋x2", originalPrice: 875 }],
  ["top-house-c4-big-bear", { title: "C4 大熊禮盒", description: "6吋輕乳酪蛋糕x1、油飯8兩x1、紅蛋x2", originalPrice: 785 }],
  ["top-house-b1-little-bear", { title: "B1 小熊禮盒", description: "草莓大理石x1、經典巧克力x1", originalPrice: 720 }],
  ["top-house-b2-little-bear", { title: "B2 小熊禮盒", description: "草莓大理石x1、手工小西點x4", originalPrice: 530 }],
  ["top-house-b3-little-bear", { title: "B3 小熊禮盒", description: "草莓大福x1、油飯8兩x1、紅蛋x2", originalPrice: 475 }],
  ["top-house-b4-little-bear", { title: "B4 小熊禮盒", description: "草莓大福x1、手工小西點x3、紅蛋x2", originalPrice: 515 }],
  ["top-house-l1-country-cheese", { title: "L1 鄉村禮盒", description: "6吋檸檬老奶奶x1、小檸檬x1、KT貓蛋糕x1、手工餅乾x1、草莓大理石x1", originalPrice: 1145 }],
  ["top-house-l2-country-cheese", { title: "L2 鄉村禮盒", description: "6吋比利時巧克力x1、草莓大理石x1、油飯8兩x1、紅蛋x2", originalPrice: 1355 }],
  ["top-house-l3-country-cheese", { title: "L3 鄉村禮盒", description: "9吋杏仁派x1、手工餅乾x1、熊大x1、小檸檬x1、油飯8兩x1、紅蛋x2", originalPrice: 1000 }],
  ["top-house-k1-creme-brulee", { description: "烤布蕾（9吋）", originalPrice: 760 }],
  ["top-house-k2-pistachio-marble", { description: "開心果雲石（6吋）", originalPrice: 760 }],
  ["top-house-k3-cheesecake", { description: "重乳酪（草莓／藍莓）（6吋）", originalPrice: 760 }],
  ["top-house-k4-light-cheesecake", { description: "輕乳酪（6吋）", originalPrice: 670 }],
  ["top-house-k5-belgian-chocolate", { description: "比利時巧克力（6吋）", originalPrice: 670 }],
  ["top-house-k6-lemon-cheesecake", { description: "檸檬老奶奶（6吋）", originalPrice: 670 }],
  ["top-house-a1-strawberry-marble", { title: "A1 草莓大理石", description: "粉嫩草莓蛋糕、雙層奶油", originalPrice: 360 }],
  ["top-house-a2-honey-cake", { title: "A2 蜂蜜蛋糕", description: "天然蜂蜜、細緻綿密", originalPrice: 360 }],
  ["top-house-a3-blueberry-angel", { title: "A3 藍莓天使", description: "藍莓慕斯、輕盈奶油", originalPrice: 360 }],
  ["top-house-a4-lemon-love", { title: "A4 檸檬之戀", description: "雙層奶油、酸甜檸檬", originalPrice: 360 }],
  ["top-house-a5-classic-chocolate", { title: "A5 經典巧克力", description: "濃郁巧克力夾心、香醇不膩口", originalPrice: 360 }],
  ["top-house-a6-left-bank-coffee-roll", { title: "A6 左岸咖啡捲", description: "咖啡奶油、迷人醉香", originalPrice: 580 }],
  ["top-house-a7-vanilla-napoleon", { title: "A7 香草拿破崙派", description: "香草奶油、酥脆千層", originalPrice: 580 }],
  ["top-house-a7-chocolate-napoleon", { title: "A7 巧克力拿破崙派", description: "巧克力奶油、酥脆千層", originalPrice: 580 }],
  ["top-house-a8-earl-grey-roll", { title: "A8 伯爵甜心捲", description: "伯爵奶油與香草布丁、茶韻清香", originalPrice: 580 }],
  ["top-house-a9-mocha-chocolate", { title: "A9 摩卡巧克力", description: "苦甜巧克力、成熟風味", originalPrice: 580 }],
  ["top-house-a10-violet", { title: "A10 紫羅蘭", description: "大甲芋頭、手作香草布丁", originalPrice: 580 }],
  ["top-house-a11-japanese-layer", { title: "A11 日式千層", description: "經典千層工法、淡雅蜜香層層細緻", originalPrice: 580 }],
  ["top-house-a12-osmanthus-oolong", { title: "A12 桂花烏龍甜心", description: "香草布丁與桂花烏龍奶油、清香優雅", originalPrice: 580 }],
]);

function topHousePurchaseMarkup(id, price = 0, flavors = []) {
  const flavorMarkup = flavors.length
    ? `<fieldset class="top-house-flavor-options"><legend>口味選擇</legend><div class="top-house-flavor-list" role="group" aria-label="選擇波士頓派口味">${flavors.map((flavor, index) => `<button class="top-house-flavor-option${index === 0 ? " is-selected" : ""}" type="button" data-top-house-flavor="${escapeAttr(flavor)}" aria-pressed="${index === 0 ? "true" : "false"}">${escapeHtml(flavor)}</button>`).join("")}</div></fieldset>`
    : "";
  return `<div class="top-house-purchase">${flavorMarkup}<button class="top-house-add-cart" type="button" data-top-house-product-id="${escapeAttr(id)}">加入購物車</button></div><p class="top-house-purchase-message" data-top-house-product-message role="status"></p>`;
}

function topHouseProductPath(id) {
  return `${TOP_HOUSE_PRODUCT_PATH_PREFIX}/${id}`;
}

function formatProductPrice(value) {
  const amount = Number(value || 0);
  return amount > 0 ? `NT$${amount.toLocaleString("zh-TW")}` : "價格洽詢";
}

const TOP_HOUSE_UPDATED_SPECIAL_IDS = new Set([
  "top-house-pa1-boston-gift", "top-house-pa2-boston-gift",
  "top-house-c1-big-bear", "top-house-c3-big-bear", "top-house-c4-big-bear",
  "top-house-l2-country-cheese", "top-house-l3-country-cheese",
  "top-house-boston-classic",
]);

function topHouseProductCardMarkup([title, image, price, id], className = "", description = "", withPurchase = false) {
  const href = topHouseProductPath(id);
  const details = TOP_HOUSE_CARD_DETAILS.get(id) || {};
  const displayTitle = details.title || title;
  const displayDescription = Object.prototype.hasOwnProperty.call(details, "cardDescription")
    ? details.cardDescription
    : details.description || description;
  const originalPrice = Number(details.originalPrice || price);
  const priceLabel = details.priceLabel || (TOP_HOUSE_UPDATED_SPECIAL_IDS.has(id) && originalPrice > Number(price)
    ? formatProductPrice(originalPrice)
    : formatProductPrice(originalPrice));
  const priceMarkup = `<span class="cake-product-price top-house-product-price">${escapeHtml(priceLabel)}</span>`;
  const descriptionMarkup = displayDescription ? `<span class="cake-product-description top-house-product-description">${escapeHtml(displayDescription)}</span>` : "";
  const purchaseMarkup = withPurchase ? topHousePurchaseMarkup(id) : "";
  return `<article class="cake-product-card top-house-product-card${className ? ` ${className}` : ""}" hidden>
    <a class="cake-product-card-link top-house-product-card-link" href="${escapeAttr(href)}"><span class="cake-product-image top-house-product-image"><img src="/images/${escapeAttr(image)}" alt="${escapeAttr(title)}" loading="lazy"></span></a>
    <div class="cake-product-meta top-house-product-meta"><a class="cake-product-title-link" href="${escapeAttr(href)}"><span class="cake-product-title top-house-product-title">${escapeHtml(displayTitle)}</span>${priceMarkup}${descriptionMarkup}</a>${purchaseMarkup}</div>
  </article>`;
}

function longCakeContent() {
  const cardList = (items, className = "") => items.map(item => topHouseProductCardMarkup(item, className)).join("");
  return `<section class="long-cake-page">
    <section class="long-cake-hero"><div class="long-cake-hero-title"><h1>彌月長條蛋糕</h1></div></section>
    <div class="long-cake-baby"><img src="/images/icon-baby.png" alt="" aria-hidden="true"></div>
    <section class="long-cake-feature" aria-labelledby="long-cake-feature-title">
      <div class="long-cake-feature-image"><a href="${escapeAttr(topHouseProductPath("top-house-a10-violet"))}"><img src="/images/a2-2.jpg" alt="A10 紫羅蘭長條蛋糕" loading="lazy"></a></div>
      <div class="long-cake-feature-copy">
        <h2 id="long-cake-feature-title"><a href="${escapeAttr(topHouseProductPath("top-house-a10-violet"))}">A10 紫羅蘭</a></h2>
        <p class="long-cake-feature-filling">內餡：大甲芋頭+布丁</p>
        <p>嚴選大甲芋頭，綿密芋泥搭配芋頭塊與手作香草布丁。<br>一口接一口，是頂家銷售NO.1的招牌蛋糕！</p>
        ${topHousePurchaseMarkup("top-house-a10-violet", 288)}
      </div>
    </section>
    <section class="long-cake-series" aria-labelledby="long-cake-hot-title">
      <div class="long-cake-heading long-cake-heading-hot"><p>TOP HOUSE CAKE</p><h2 id="long-cake-hot-title">熱銷蛋糕系列</h2></div>
      <div class="long-cake-grid long-cake-grid-five">${cardList(LONG_CAKE_HOT_PRODUCTS)}</div>
    </section>
    <section class="long-cake-series long-cake-series-second" aria-labelledby="long-cake-marble-title">
      <div class="long-cake-heading long-cake-heading-hot"><h2 id="long-cake-marble-title">熱銷蛋糕系列</h2></div>
      <div class="long-cake-grid long-cake-grid-five">${cardList(LONG_CAKE_MARBLE_PRODUCTS)}</div>
    </section>
    <section class="long-cake-napoleon" aria-labelledby="long-cake-napoleon-title">
      <div class="long-cake-heading long-cake-heading-hot long-cake-heading-napoleon"><h2 id="long-cake-napoleon-title">拿破崙派</h2><p>MILLE-FEUILLE</p></div>
      <div class="long-cake-grid long-cake-grid-two">${cardList(LONG_CAKE_NAPOLEON_PRODUCTS, "long-cake-napoleon-product")}</div>
    </section>
    <section class="boston-dm" id="long-cake-dm">
      <a href="https://drive.google.com/file/d/1gB4kJcxl41n37cECHSsaaqRxJhWQ1Znn/view?usp=drive_link" target="_blank" rel="noreferrer" class="boston-dm-title"><strong>彌月禮盒DM下載</strong><span>⟶</span></a>
      <a href="https://drive.google.com/file/d/1gB4kJcxl41n37cECHSsaaqRxJhWQ1Znn/view?usp=drive_link" target="_blank" rel="noreferrer" class="boston-dm-icon" aria-label="查看彌月禮盒 DM"><span class="boston-dm-book" aria-hidden="true"></span></a>
      <p>完整商品資訊及價格，請參閱彌月商品目錄!</p>
    </section>
  </section>`;
}

function onlineLongCakeContent() {
  return storefrontCatalogContent("long-cakes");
}

function onlineTeaPartyContent() {
  return storefrontCatalogContent("tea-party");
}

const PAIRING_FEATURES = [
  ["蝴蝶酥", "simg-5.jpg"],
  ["夏威夷豆塔", "simg-4-1.jpg"],
  ["手工餅乾", "simg-2.jpg"],
  ["鈕釦牛軋餅", "simg-3.jpg"],
];

const PAIRING_PRODUCTS = [
  ["黃金乳酪球", "s12.jpg", "", 60, "top-house-pairing-golden-cheese-ball"],
  ["草莓大福", "s10.jpg", "", 55, "top-house-pairing-strawberry-daifuku"],
  ["泡芙", "s14.jpg", "", 45, "top-house-pairing-cream-puff"],
  ["KT蛋糕", "s8.jpg", "", 45, "top-house-pairing-kt-cake"],
  ["熊大蛋糕", "s41.jpg", "", 45, "top-house-pairing-brown-bear-cake"],
  ["小檸檬", "s9.jpg", "", 35, "top-house-pairing-mini-lemon"],
  ["珍珠脆糖小泡芙", "pearl-crunch-puff.png", "", 60, "top-house-pairing-pearl-crunch-puff"],
  ["鈕釦牛軋餅", "button.jpg", "", 70, "top-house-pairing-button-nougat"],
  ["杏仁千層酥", "mille-feuille.jpg", "", 130, "top-house-pairing-almond-layer"],
  ["杏加", "photo-1-6.jpg", "", 60, "top-house-pairing-almond-cracker"],
  ["手工餅乾", "s13.jpg", "", 45, "top-house-pairing-handmade-cookie-s13"],
  ["手工餅乾", "s22.jpg", "", 45, "top-house-pairing-handmade-cookie-s22"],
  ["夏威夷豆塔", "hawaiian.jpg", "", 50, "top-house-pairing-hawaiian-nut-tart"],
  ["達克瓦茲", "dacquoise-3.jpg", "", 60, "top-house-pairing-dacquoise"],
  ["蝴蝶酥", "palmiers.jpg", "", 40, "top-house-pairing-palmiers"],
  ["手工餅乾", "cookies-2.png", "", 45, "top-house-pairing-handmade-cookie-2"],
  ["手工餅乾", "cookies-1.png", "", 45, "top-house-pairing-handmade-cookie-1"],
  ["栗子燒", "chestnut-cake.png", "", 60, "top-house-pairing-chestnut-cake"],
  ["洋菓子", "japanese-pastry-2.png", "草莓", 45, "top-house-pairing-japanese-pastry-strawberry"],
  ["洋菓子", "japanese-pastry.png", "巧克力", 45, "top-house-pairing-japanese-pastry-chocolate"],
  ["油飯-1斤", "s3.jpg", "", 180, "top-house-pairing-oil-rice-1-jin"],
  ["油飯-半斤", "s4.jpg", "", 90, "top-house-pairing-oil-rice-half-jin"],
  ["1斤油飯禮盒", "s7.jpg", "含紅蛋2入", 260, "top-house-pairing-oil-rice-gift-box"],
  ["紅蛋-2入", "s6.jpg", "", 30, "top-house-pairing-red-eggs"],
  ["大雞腿", "simg-1.jpg", "", 90, "top-house-pairing-chicken-leg"],
  ["紅龜", "red-turtle.png", "", 45, "top-house-pairing-red-turtle"],
  ["紅圓", "s24.jpg", "", 45, "top-house-pairing-red-round"],
];

function pairingContent() {
  const featureCards = PAIRING_FEATURES.map(([title, image]) => `
    <article class="pairing-feature-card">
      <img src="/images/${escapeAttr(image)}" alt="${escapeAttr(title)}" loading="lazy">
      <h3>${escapeHtml(title)}</h3>
      <span class="pairing-rule" aria-hidden="true"></span>
    </article>`).join("");
  const bostonCards = [
    topHouseProductCardMarkup(["波士頓派", "poston-cream-pie-1.png", 260, "top-house-boston-classic"], "pairing-product pairing-boston"),
  ];
  const productCards = [...bostonCards, ...PAIRING_PRODUCTS.map(([title, image, note, price, id]) => topHouseProductCardMarkup([title, image, price, id], note ? "pairing-product has-note" : "pairing-product"))].join("");
  return `<section class="pairing-page">
    <section class="pairing-hero" aria-labelledby="pairing-title">
      <h1 id="pairing-title">搭配單品</h1>
    </section>
    <div class="pairing-baby"><img src="/images/icon-baby.png" alt="" aria-hidden="true"></div>
    <section class="pairing-intro">
      <h2>油飯及手工小西點</h2>
      <p>O I L&nbsp;&nbsp; R I C E&nbsp;&nbsp; A N D&nbsp;&nbsp; D E S S E R T</p>
    </section>
    <section class="pairing-feature-section" aria-labelledby="pairing-feature-title">
      <h2 id="pairing-feature-title" class="sr-only">油飯及手工小西點精選</h2>
      <div class="pairing-feature-grid">${featureCards}</div>
    </section>
    <section class="pairing-products" aria-labelledby="pairing-products-title">
      <h2 id="pairing-products-title" class="sr-only">搭配單品商品列表</h2>
      <div class="pairing-product-grid">${productCards}</div>
    </section>
    <aside class="pairing-tip"><span class="pairing-tip-icon" aria-hidden="true"></span><p>另有素食油飯</p></aside>
    <section class="boston-dm" id="pairing-dm">
      <a href="https://drive.google.com/file/d/1gB4kJcxl41n37cECHSsaaqRxJhWQ1Znn/view?usp=drive_link" target="_blank" rel="noreferrer" class="boston-dm-title"><strong>彌月禮盒DM下載</strong><span>⟶</span></a>
      <a href="https://drive.google.com/file/d/1gB4kJcxl41n37cECHSsaaqRxJhWQ1Znn/view?usp=drive_link" target="_blank" rel="noreferrer" class="boston-dm-icon" aria-label="查看彌月禮盒 DM"><span class="boston-dm-book" aria-hidden="true"></span></a>
      <p>完整商品資訊及價格，請參閱彌月商品目錄!</p>
    </section>
  </section>`;
}

function thankYouCardContent() {
  return `<section class="thankyou-page">
    <section class="thankyou-hero" aria-labelledby="thankyou-title">
      <h1 id="thankyou-title">彌月謝卡</h1>
    </section>
    <div class="thankyou-baby"><img src="/images/icon-baby.png" alt="" aria-hidden="true"></div>
    <section class="thankyou-content">
      <section class="thankyou-intro" aria-labelledby="thankyou-style-title">
        <h2 id="thankyou-style-title">謝卡樣式</h2>
        <ul>
          <li>訂購即可免費製作文字謝卡。</li>
          <li>訂購滿35盒，免費升級精美相片謝卡。</li>
        </ul>
      </section>
      <div class="thankyou-grid">
        <figure><img src="/images/baby-card-a.jpg" alt="A款相片謝卡" loading="lazy"></figure>
        <figure><img src="/images/baby-card-b.jpg" alt="B款文字謝卡與交貨提醒" loading="lazy"></figure>
      </div>
    </section>
  </section>`;
}

function roundPieContent() {
  const cards = ROUND_PIE_PRODUCTS.map(item => topHouseProductCardMarkup(item, "round-pie-product")).join("");
  return `<section class="round-pie-page">
    <section class="round-pie-hero"><h1>圓圓派</h1></section>
    <section class="round-pie-products">
      <div class="round-pie-grid">${cards}</div>
    </section>
    <section class="boston-dm" id="round-pie-dm">
      <a href="https://drive.google.com/file/d/1gB4kJcxl41n37cECHSsaaqRxJhWQ1Znn/view?usp=drive_link" target="_blank" rel="noreferrer" class="boston-dm-title"><strong>彌月禮盒DM下載</strong><span>⟶</span></a>
      <a href="https://drive.google.com/file/d/1gB4kJcxl41n37cECHSsaaqRxJhWQ1Znn/view?usp=drive_link" target="_blank" rel="noreferrer" class="boston-dm-icon" aria-label="查看彌月禮盒 DM"><span class="boston-dm-book" aria-hidden="true"></span></a>
      <p>完整商品資訊及價格，請參閱彌月商品目錄!</p>
    </section>
  </section>`;
}

function countryCheeseContent() {
  const cards = COUNTRY_CHEESE_GIFTS.map(([image, label, description, price, id]) => topHouseProductCardMarkup([label, image, price, id], "country-cheese-product-card", description)).join("");
  const styleCards = COUNTRY_CHEESE_STYLES.map(([image, label]) => "<figure class=\"big-bear-style-card\"><img src=\"/images/" + escapeAttr(image) + "\" alt=\"" + escapeAttr(label) + "\" loading=\"lazy\"></figure>").join("");
  return "<section class=\"big-bear-page country-cheese-page\"><section class=\"big-bear-hero\"><div class=\"big-bear-hero-title\"><h1>鄉村乳酪禮盒</h1></div></section><div class=\"big-bear-baby\"><img src=\"/images/icon-baby.png\" alt=\"\" aria-hidden=\"true\"></div><section class=\"big-bear-section country-cheese-products\"><div class=\"big-bear-grid big-bear-grid-three\">" + cards + "</div></section><section class=\"big-bear-styles\"><h2>••• 禮盒款式 •••</h2><div class=\"big-bear-style-grid\">" + styleCards + "</div></section><section class=\"boston-dm\" id=\"country-cheese-dm\"><a href=\"https://drive.google.com/file/d/1gB4kJcxl41n37cECHSsaaqRxJhWQ1Znn/view?usp=drive_link\" target=\"_blank\" rel=\"noreferrer\" class=\"boston-dm-title\"><strong>彌月禮盒DM下載</strong><span>⟶</span></a><a href=\"https://drive.google.com/file/d/1gB4kJcxl41n37cECHSsaaqRxJhWQ1Znn/view?usp=drive_link\" target=\"_blank\" rel=\"noreferrer\" class=\"boston-dm-icon\" aria-label=\"查看彌月禮盒 DM\"><span class=\"boston-dm-book\" aria-hidden=\"true\"></span></a><p>完整商品資訊及價格，請參閱彌月商品目錄!</p></section></section>";
}


const BIG_BEAR_PATH = "/頂家彌月/大熊-小熊禮盒";
const PRODUCT_INTRO_PATH = "/產品介紹";
const TOP_HOUSE_PAGE_PATHS = new Set([
  BOSTON_PIE_PATH,
  BIG_BEAR_PATH,
  COUNTRY_CHEESE_PATH,
  ROUND_PIE_PATH,
  LONG_CAKE_PATH,
  PAIRING_PATH,
]);
const EMERALD_LYSK_PATH = "/product-item/綠寶石萊思克季節限定-1870";
const BEAN_TART_PATH = "/product-item/豆塔禮盒";
const TASTE_APPLY_PATH = "/頂家彌月/taste_apply";
const FROZEN_BREAD_PATH = "/產品介紹/冷凍麵包";
const TEA_PARTY_MENU_URL = "https://drive.google.com/file/d/1er1p47aIpdFC6D4mAxSWVVTx3-xdV8R9/view?usp=drive_link";
const TEA_PARTY_MENU_ASSETS = [
  ["S__298065927.jpg", "tea-party-menu-bread.jpg"],
  ["S__298065928.jpg", "tea-party-menu-desserts-drinks.jpg"],
];
const TEA_PARTY_RECOMMENDATION_ASSETS = [
  ["S__299147277.jpg", "tea-party-recommend-70.jpg"],
  ["S__299147278_0.jpg", "tea-party-recommend-80.jpg"],
  ["S__299147279_0.jpg", "tea-party-recommend-100.jpg"],
  ["S__299147280_0.jpg", "tea-party-recommend-120.jpg"],
];
const TEA_PARTY_RECOMMENDATION_CARDS = [
  ["tea-party-recommend-70.jpg", "70 元點心餐盒"],
  ["tea-party-recommend-80.jpg", "80 元點心餐盒"],
  ["tea-party-recommend-100.jpg", "100 元點心餐盒"],
  ["tea-party-recommend-120.jpg", "120 元點心餐盒"],
];
const STORE_INFO_HERO_SOURCE = "/images/headtitle-bg6.jpg";
const BIRTHDAY_CAKE_PAGE_TITLE = "蛋糕 (下方有DM供下載)";

const SEASONAL_CATALOGS = new Map([
  [FROZEN_BREAD_PATH, {
    title: "歐式麵包(冷凍)",
    eyebrow: "EUROPEAN BREAD (FROZEN)",
    intro: "嚴選歐式麵包品項，方便冷凍保存，隨時享用森森的手作風味。",
    products: [
      ["職人手感麵包", "bread.jpg", "手作麵包"],
      ["奶露芒果麵包", "truffle-mango-bread.jpg", "季節風味"],
      ["甜麵包系列", "party-sweet-bread-1.jpg", "手作麵包"],
      ["甜麵包系列", "party-sweet-bread-4.jpg", "手作麵包"],
      ["鹹麵包系列", "party-salty-bread-2.jpg", "手作麵包"],
      ["鹹麵包系列", "party-salty-bread-3.jpg", "手作麵包"],
      ["鹹麵包系列", "party-salty-bread-5.jpg", "手作麵包"],
      ["鹹麵包系列", "party-salty-bread-7.jpg", "手作麵包"],
      ["鹹麵包系列", "party-salty-bread-8.jpg", "手作麵包"],
    ],
  }],
]);

const CAKE_SECTIONS = [
  {
    eyebrow: "BIRTHDAY CAKE",
    title: BIRTHDAY_CAKE_PAGE_TITLE,
    icon: "/images/icon-cake.png",
    products: [
      ["綠寶石萊思克<br>(季節限定)", "10", "cake-2024-11.png", "/product-item/%e7%b6%a0%e5%af%b6%e7%9f%b3%e8%90%8a%e6%80%9d%e5%85%8b%e5%ad%a3%e7%af%80%e9%99%90%e5%ae%9a-1870/"],
      ["草莓萊思克(季<br>節限定)", "17", "cake-2024-10.png", "/product-item/%e8%8d%89%e8%8e%93%e8%90%8a%e6%80%9d%e5%85%8b%e5%ad%a3%e7%af%80%e9%99%90%e5%ae%9a-1868/"],
      ["焦糖派對", "31", "cake-2024-1.png", "/product-item/%e7%84%a6%e7%b3%96%e6%b4%be%e5%b0%8d-732/"],
      ["古拉瓦", "14", "cake-21.png", "/product-item/%e5%8f%a4%e6%8b%89%e7%93%a6/"],
      ["百香洋梨", "25", "cake-2024-2.png", "/product-item/%e7%99%be%e9%a6%99%e6%b4%8b%e6%a2%a8-728/"],
      ["繽紛世界", "34", "cake-2020-12.png", "/product-item/%e7%b9%bd%e7%b4%9b%e4%b8%96%e7%95%8c/"],
      ["摩卡", "16", "cake-15-2.png", "/product-item/%e6%91%a9%e5%8d%a1/"],
      ["榛果脆心巧思", "10", "cake-13-1.png", "/product-item/%e6%a6%9b%e6%9e%9c%e8%84%86%e5%bf%83%e5%b7%a7%e6%80%9d/"],
      ["黑森林", "17", "cake-2020-4.png", "/product-item/%e9%bb%91%e6%a3%ae%e6%9e%97/"],
      ["雪芙蕾", "20", "cake-11.png", "/product-item/%e9%9b%aa%e8%8a%99%e8%95%be/"],
    ],
    loadMoreProducts: [
      ["馬卡龍森林", "34", "cake-2020-15.png", "/product-item/%e9%a6%ac%e5%8d%a1%e9%be%8d%e6%a3%ae%e6%9e%97/"],
      ["草莓修多(季節限定)", "5", "cake-9.png", "/product-item/%e8%8d%89%e8%8e%93%e4%bf%ae%e5%a4%9a%e5%ad%a3%e7%af%80%e9%99%90%e5%ae%9a/"],
      ["玫瑰花束", "3", "cake-2024-6.png", "/product-item/%e7%8e%ab%e7%91%b0%e8%8a%b1%e6%9d%9f-210/"],
      ["波笛", "3", "cake-2024-7.png", "/product-item/%e6%b3%a2%e7%ac%9b-209/"],
      ["泡芙王國", "9", "cake-5-2.png", "/product-item/%e6%b3%a1%e8%8a%99%e7%8e%8b%e5%9c%8b/"],
      ["宇治禾風", "3", "cake-2024-8.png", "/product-item/%e5%ae%87%e6%b2%bb%e7%a6%be%e9%a2%a8-205/"],
      ["藍莓萊思克", "2", "cake-2024-9.png", "/product-item/%e8%97%8d%e8%8e%93%e8%90%8a%e6%80%9d%e5%85%8b-204/"],
      ["天使", "6", "cake-2020-8.png", "/product-item/%e5%a4%a9%e4%bd%bf/"],
    ],
    loadMore: true,
  },
  {
    eyebrow: "CARTOON SHAPE CAKE",
    title: "造型蛋糕",
    products: [
      ["蜘蛛人", "8", "dsc03882.png", "/product-item/%e8%9c%98%e8%9b%9b%e4%ba%ba-1157/"],
      ["北極熊", "11", "cake-2020-9.png", "/product-item/%e5%8c%97%e6%a5%b5%e7%86%8a/"],
      ["喜八柴柴", "5", "cake-2024-3.png", "/product-item/%e5%96%9c%e5%85%ab%e6%9f%b4%e6%9f%b4-259/"],
      ["拉拉熊", "5", "cake-cartoon-6.png", "/product-item/%e6%8b%89%e6%8b%89%e7%86%8a/"],
      ["皮卡丘", "9", "cake-2024-5.png", "/product-item/%e7%9a%ae%e5%8d%a1%e4%b8%98/"],
      ["可愛兔", "5", "cake-cartoon-2-2.png", "/product-item/%e5%8f%af%e6%84%9b%e5%85%94/"],
    ],
  },
  {
    eyebrow: "ICE CREAM CAKE",
    title: "冰淇淋蛋糕",
    products: [
      ["OREO", "36", "cake-2024-15.png", "/product-item/oreo%e5%86%b0%e6%b7%87%e6%b7%8b%e8%9b%8b%e7%b3%95-1878/"],
      ["黃色小鴨", "23", "cake-2024-14.png", "/product-item/%e9%bb%83%e8%89%b2%e5%b0%8f%e9%b4%a8-1876/"],
      ["莓麗朵", "24", "cake-2024-12.png", "/product-item/%e8%8e%93%e9%ba%97%e6%9c%b5-245/"],
      ["黑爵士", "22", "cake-2024-13.png", "/product-item/%e9%bb%91%e7%88%b5%e5%a3%ab-207/"],
    ],
  },
];

// New photos supplied in the repository's 圖片 folder.  Their inventory rows and
// detail snapshots are generated from these source images.
const NEW_PRODUCT_IMAGE_GALLERIES = {
  souvenirs: [
    "S__294150148_0.jpg",
    "S__294150149_0.jpg",
    "S__294150150_0.jpg",
    "S__294150152_0.jpg",
    "S__294150153_0.jpg",
    "S__294150154_0.jpg",
    "S__294150155_0.jpg",
    "S__294150158_0.jpg",
  ],
  birthdayCakes: [
    "S__294150160_0.jpg",
    "S__294150161_0.jpg",
    "S__294150162_0.jpg",
    "S__294150163_0.jpg",
    "S__294150164_0.jpg",
    "S__294150165_0.jpg",
    "S__294150166_0.jpg",
  ],
};
const NEW_SOUVENIR_PRODUCT_TITLES = {
  2: "鐵觀音土鳳梨酥",
  3: "綜合土鳳梨酥",
  4: "土鳳梨酥禮盒",
  5: "經典奶油餅禮盒",
  6: "經典禮盒",
  7: "玫瑰鹽菠蘿蛋黃酥禮盒",
  8: "綠豆椪禮盒（6入）",
  11: "月光禮盒",
};
const NEW_SOUVENIR_PRODUCT_NUMBERS = [2, 3, 4, 5, 6, 7, 8, 11];
const NEW_BIRTHDAY_CAKE_PRODUCT_TITLES = {
  1: "暮色芝麻",
  2: "芭梨甜心",
  3: "芋馨",
  4: "OREO交響曲",
  5: "芒果好忙",
  6: "草莓雙重奏",
  7: "生日蛋糕新品圖片 07",
};

const NEW_IMAGE_PRODUCT_RECORDS = [
  ...NEW_PRODUCT_IMAGE_GALLERIES.souvenirs.map((image, index) => {
    const number = NEW_SOUVENIR_PRODUCT_NUMBERS[index];
    const paddedNumber = String(number).padStart(2, "0");
    const isMungBeanPastry = number === 8;
    return {
      id: `new-souvenir-image-${paddedNumber}`,
      title: NEW_SOUVENIR_PRODUCT_TITLES[number],
      path: `/product-item/伴手禮新品圖片-${paddedNumber}`,
      image,
      kind: "souvenir",
      category: "伴手禮",
      ...(isMungBeanPastry ? {
        description: "綠豆椪禮盒（6入），可選純綠豆椪、蛋黃綠豆椪或綜合綠豆椪。",
        priceValue: 450,
        variants: {
          sizes: { "6入": 450 },
          flavors: ["純綠豆椪", "蛋黃綠豆椪", "綜合綠豆椪"],
          flavorCount: 1,
          flavorPrices: { "純綠豆椪": 450, "蛋黃綠豆椪": 450, "綜合綠豆椪": 450 },
        },
      } : {}),
    };
  }),
  ...NEW_PRODUCT_IMAGE_GALLERIES.birthdayCakes.map((image, index) => ({
    id: `new-birthday-cake-image-${String(index + 1).padStart(2, "0")}`,
    title: NEW_BIRTHDAY_CAKE_PRODUCT_TITLES[index + 1] || `生日蛋糕新品圖片 ${String(index + 1).padStart(2, "0")}`,
    path: `/product-item/生日蛋糕新品圖片-${String(index + 1).padStart(2, "0")}`,
    image,
    kind: "cake",
    category: "生日蛋糕",
  })),
];
const ACTIVE_NEW_IMAGE_PRODUCT_RECORDS = NEW_IMAGE_PRODUCT_RECORDS.filter((record) => !RETIRED_PRODUCT_IDS.has(record.id));
const NEW_IMAGE_PRODUCT_BY_ID = new Map(ACTIVE_NEW_IMAGE_PRODUCT_RECORDS.map((record) => [record.id, record]));
const NEW_BIRTHDAY_CAKE_PRODUCT_ROWS = ACTIVE_NEW_IMAGE_PRODUCT_RECORDS
  .filter((record) => record.kind === "cake")
  .map((record) => [record.title, "0", record.image, record.path]);

function readAutomaticProductDetailRecords() {
  // Product content belongs to D1. The build only emits reusable page shells;
  // it must not read the old local JSON exports.
  return [];
}

// These products were created through the online admin after the last static
// snapshot. Keep lightweight route shells in the repository so their API-backed
// detail pages do not return a Vercel 404 before the next catalog export.
const DYNAMIC_PRODUCT_DETAIL_RECORDS = [
  {
    id: "souvenir-mixed-gift-box",
    title: "綜合禮盒",
    path: "/product-item/綜合禮盒",
    image: "/images/S__304472079_0.jpg",
    kind: "souvenir",
    category: "伴手禮",
    description: "七種雙拼搭配任選一款，提供 10 入與 12 入禮盒。",
    priceValue: 350,
    size: "10入／12入",
    variants: {
      optionLabel: "搭配組合",
      sizes: {
        "蝴蝶酥5＋鐵觀音鳳梨酥5": 350,
        "蝴蝶酥5＋土鳳梨酥5": 350,
        "肉鬆餅5＋鐵觀音鳳梨酥5": 475,
        "肉鬆餅5＋蝴蝶酥5": 525,
        "法西斯5＋蝴蝶酥5": 425,
        "法西斯5＋奶油餅5": 415,
        "奶油餅6＋鐵觀音鳳梨酥6": 408,
      },
      defaultSize: "蝴蝶酥5＋鐵觀音鳳梨酥5",
      sizeImages: {
        "蝴蝶酥5＋鐵觀音鳳梨酥5": ["/images/S__304472079_0.jpg"],
        "蝴蝶酥5＋土鳳梨酥5": ["/images/S__304472080_0.jpg"],
        "肉鬆餅5＋鐵觀音鳳梨酥5": ["/images/S__304472087_0.jpg"],
        "肉鬆餅5＋蝴蝶酥5": ["/images/S__304472083_0.jpg"],
        "法西斯5＋蝴蝶酥5": ["/images/S__304472084_0.jpg"],
        "法西斯5＋奶油餅5": ["/images/S__304472085_0.jpg"],
        "奶油餅6＋鐵觀音鳳梨酥6": ["/images/S__304472086_0.jpg"],
      },
    },
  },
  {
    id: "rose-salt-egg-yolk-gift",
    title: "玫瑰鹽蛋黃酥禮盒（9入）",
    path: "/product-item/玫瑰鹽蛋黃酥禮盒",
    image: "/images/S__294150156_0.webp",
    kind: "souvenir",
    category: "伴手禮",
    description: "玫瑰鹽蛋黃酥禮盒（9入），可選烏豆沙、芋頭、抹茶或棗泥其中一種口味。",
    priceValue: 675,
    size: "9入",
    variants: { sizes: { "9入": 675 }, flavors: ["烏豆沙", "芋頭", "抹茶", "棗泥"], flavorCount: 1, flavorPrices: { "烏豆沙": 675, "芋頭": 675, "抹茶": 675, "棗泥": 675 } },
  },
  {
    id: "玫瑰鹽綜合蛋黃酥禮盒",
    title: "玫瑰鹽綜合蛋黃酥禮盒（9入）",
    path: "/product-item/玫瑰鹽綜合蛋黃酥禮盒",
    image: "/images/S__294150156_0.webp",
    kind: "souvenir",
    category: "伴手禮",
    description: "玫瑰鹽綜合蛋黃酥禮盒（9入），烏豆沙、芋頭、抹茶、棗泥任選三入。",
    priceValue: 675,
    size: "9入",
    variants: { sizes: { "9入": 675 }, flavors: ["烏豆沙", "芋頭", "抹茶", "棗泥"], flavorCount: 3 },
  },
  {
    id: "蛋黃綠豆椪禮盒-mu5bhpph",
    title: "蛋黃綠豆椪禮盒",
    path: "/product-item/蛋黃綠豆椪禮盒-mu5bhpph",
    image: "/images/news/1789636712810-3ec04626-1336-4dd9-9553-8308b35a664c.jpg",
    kind: "souvenir",
    category: "伴手禮",
    description: "",
  },
  {
    id: "綜合綠豆椪禮盒",
    title: "綜合綠豆椪禮盒",
    path: "/product-item/綜合綠豆椪禮盒",
    image: "/images/news/1789636633880-c0110b74-90fc-4141-b5a1-ee1eb4bce16c.jpg",
    kind: "souvenir",
    category: "伴手禮",
    description: "",
  },
].filter((record) => !RETIRED_PRODUCT_IDS.has(record.id));
const AUTOMATIC_PRODUCT_DETAIL_RECORDS = readAutomaticProductDetailRecords()
  .filter((record) => !RETIRED_PRODUCT_IDS.has(record.id));
const DYNAMIC_PRODUCT_DETAIL_BY_ID = new Map(DYNAMIC_PRODUCT_DETAIL_RECORDS.map((record) => [record.id, record]));
const AUTOMATIC_PRODUCT_DETAIL_BY_ID = new Map(AUTOMATIC_PRODUCT_DETAIL_RECORDS.map((record) => [record.id, record]));

const BIRTHDAY_CAKE_PRODUCT_RECORDS = [
  ...CAKE_SECTIONS[0].products,
  ...(CAKE_SECTIONS[0].loadMoreProducts || []),
].map(([title, likes, image, href]) => ({
  title: stripTags(title),
  likes,
  image,
  href,
  path: localPathFromUrl(new URL(href, SOURCE_ORIGIN).href),
}));

const BIRTHDAY_CAKE_PRODUCT_PATHS = new Set(BIRTHDAY_CAKE_PRODUCT_RECORDS.map((product) => product.path));
const CAKE_PRODUCT_RECORDS = CAKE_SECTIONS.flatMap((section) => [
  ...section.products,
  ...(section.loadMoreProducts || []),
]).map(([title, likes, image, href]) => ({
  title: stripTags(title),
  likes,
  image,
  href,
  path: localPathFromUrl(new URL(href, SOURCE_ORIGIN).href),
}));
const CAKE_PRODUCT_PATHS = new Set(CAKE_PRODUCT_RECORDS.map((product) => product.path));
const CAKE_PRODUCT_DATA = new Map(CAKE_PRODUCT_RECORDS.map((product) => [product.path, product]));
const CAKE_PRODUCT_CATEGORY_LABELS = new Map();
const cakeCategoryLabels = ["所有蛋糕, 生日蛋糕", "所有蛋糕, 造形蛋糕", "冰淇淋蛋糕, 所有蛋糕"];
CAKE_SECTIONS.forEach((section, index) => {
  [...section.products, ...(section.loadMoreProducts || [])].forEach(([, , , href]) => {
    CAKE_PRODUCT_CATEGORY_LABELS.set(localPathFromUrl(new URL(href, SOURCE_ORIGIN).href), cakeCategoryLabels[index]);
  });
});
ACTIVE_NEW_IMAGE_PRODUCT_RECORDS
  .filter((record) => record.kind === "cake")
  .forEach((record) => CAKE_PRODUCT_CATEGORY_LABELS.set(record.path, "所有蛋糕, 生日蛋糕"));

const NAV_ITEMS = [
  ["關於森森", "/%e9%97%9c%e6%96%bc%e6%a3%ae%e6%a3%ae/"],
  ["最新消息", "/%e6%9c%80%e6%96%b0%e6%b6%88%e6%81%af/"],
  ["線上商城", "/%e7%94%a2%e5%93%81%e4%bb%8b%e7%b4%b9/"],
  ["酒會/茶會", `${encodeURI(TEA_PARTY_PATH)}/`],
  ["伴手禮", "/%e7%94%a2%e5%93%81%e4%bb%8b%e7%b4%b9/%e4%bc%b4%e6%89%8b%e7%a6%ae/"],
  ["頂家彌月專區", "/%e9%a0%82%e5%ae%b6%e5%bd%8c%e6%9c%88/%e6%b3%a2%e5%a3%ab%e9%a0%93%e6%b4%be%e7%b3%bb%e5%88%97/"],
  ["常見問題", "/%e5%b8%b8%e8%a6%8b%e5%95%8f%e9%a1%8c/"],
  ["門市資訊", "/%e9%96%80%e5%b8%82%e8%b3%87%e8%a8%8a/"],
  ["連絡我們", "/contact/"],
];

const BRANDED_HERO_PATHS = new Set([
  "/關於森森",
  "/最新消息",
  "/產品介紹",
  ONLINE_LONG_CAKE_PATH,
  ONLINE_TEA_PARTY_PATH,
  FROZEN_BREAD_PATH,
  "/頂家彌月",
  "/頂家彌月/波士頓派系列",
  "/常見問題",
  "/門市資訊",
  "/contact",
  "/產品介紹/伴手禮",
]);

const NAV_CHILDREN = new Map([
  ["線上商城", [
    ["長條蛋糕", `${encodeURI(ONLINE_LONG_CAKE_PATH)}/`],
    ["點心餐盒", `${encodeURI(ONLINE_TEA_PARTY_PATH)}/`],
    ["歐式麵包(冷凍)", `${encodeURI(FROZEN_BREAD_PATH)}/`],
  ]],
  ["酒會/茶會", [
    ["茶會點心", `${encodeURI(TEA_PARTY_PATH)}/`],
  ]],
  ["頂家彌月專區", [
    ["彌月試吃申請", "/%e9%a0%82%e5%ae%b6%e5%bd%8c%e6%9c%88/taste_apply/"],
    ["波士頓派系列", "/%e9%a0%82%e5%ae%b6%e5%bd%8c%e6%9c%88/%e6%b3%a2%e5%a3%ab%e9%a0%93%e6%b4%be%e7%b3%bb%e5%88%97/"],
    ["大熊/小熊禮盒", "/%e9%a0%82%e5%ae%b6%e5%bd%8c%e6%9c%88/%e5%a4%a7%e7%86%8a-%e5%b0%8f%e7%86%8a%e7%a6%ae%e7%9b%92/"],
    ["圓圓派", "/%e9%a0%82%e5%ae%b6%e5%bd%8c%e6%9c%88/%e5%9c%93%e5%9c%93%e6%b4%be-744/"],
    ["鄉村乳酪禮盒", "/%e9%a0%82%e5%ae%b6%e5%bd%8c%e6%9c%88/%e9%a6%99%e6%9d%91%e4%b9%b3%e9%85%aa%e7%a6%ae%e7%9b%92/"],
    ["長條蛋糕", "/%e9%a0%82%e5%ae%b6%e5%bd%8c%e6%9c%88/%e5%bd%8c%e6%9c%88%e9%95%b7%e6%a2%9d%e8%9b%8b%e7%b3%95/"],
    ["搭配單品", "/%e9%a0%82%e5%ae%b6%e5%bd%8c%e6%9c%88/%e6%90%ad%e9%85%8d%e5%96%ae%e5%93%81/"],
    ["彌月謝卡", "/%e9%a0%82%e5%ae%b6%e5%bd%8c%e6%9c%88/%e5%bd%8c%e6%9c%88%e8%ac%9d%e5%8d%a1/"],
  ]],
]);

const STORE_MODULE_PAGES = [
  { url: `https://www.sensen.com.tw${BIRTHDAY_CAKE_PATH}/`, title: BIRTHDAY_CAKE_PAGE_TITLE },
  { url: `https://www.sensen.com.tw${ONLINE_LONG_CAKE_PATH}/`, title: "長條蛋糕" },
  { url: `https://www.sensen.com.tw${ONLINE_TEA_PARTY_PATH}/`, title: "點心餐盒" },
  { url: `https://www.sensen.com.tw${FROZEN_BREAD_PATH}/`, title: "歐式麵包(冷凍)" },
  { url: "https://www.sensen.com.tw/customer/admin/", title: "會員登入" },
  { url: "https://www.sensen.com.tw/customer/admin/backup/", title: "會員後台" },
  { url: "https://www.sensen.com.tw/checkout/", title: "結帳" },
  { url: "https://www.sensen.com.tw/orders/", title: "我的訂單" },
];

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function normalizeCrawlPayload(payload) {
  if (Array.isArray(payload)) return payload;
  if (Array.isArray(payload.data)) return payload.data;
  if (Array.isArray(payload.pages)) return payload.pages;
  if (Array.isArray(payload.results)) return payload.results;
  return [];
}

function decodeEntities(value) {
  return String(value)
    .replace(/&#(\d+);/g, (match, code) => String.fromCharCode(Number(code)))
    .replace(/&#x([a-f0-9]+);/gi, (match, code) => String.fromCharCode(parseInt(code, 16)))
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#8211;/g, "–")
    .replace(/&#8217;/g, "’")
    .replace(/&#8220;/g, "“")
    .replace(/&#8221;/g, "”")
    .replace(/&nbsp;/g, " ");
}

function stripTags(value) {
  return decodeEntities(String(value).replace(/<[^>]*>/g, "")).trim();
}

function readWordPressPages() {
  const records = [];
  for (const filePath of WP_FILES) {
    if (!fs.existsSync(filePath)) continue;
    const payload = readJson(filePath);
    if (!Array.isArray(payload)) continue;
    for (const item of payload) {
      if (!item.link || !isVisiblePage(item.link)) continue;
      records.push({
        url: item.link,
        title: stripTags(item.title?.rendered || item.slug || "森森點心坊"),
        html: wpContentForItem(item),
        imageSource: item._embedded?.["wp:featuredmedia"]?.[0]?.source_url || firstImageSource(item.content?.rendered),
        source: "wordpress-api",
        date: item.date,
      });
    }
  }
  return records;
}

function xmlValue(block, tag) {
  const match = block.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`));
  if (!match) return "";
  const value = match[1].trim();
  const cdata = value.match(/^<!\[CDATA\[([\s\S]*)\]\]>$/);
  return cdata ? cdata[1] : decodeEntities(value);
}

function xmlPostMeta(item, key) {
  for (const match of item.matchAll(/<wp:postmeta\b[\s\S]*?<\/wp:postmeta>/g)) {
    if (xmlValue(match[0], "wp:meta_key") === key) return xmlValue(match[0], "wp:meta_value");
  }
  return "";
}

function builderHtmlFromItem(item) {
  const rawObject = xmlPostMeta(item, "mfn-page-object");
  if (!rawObject) return { html: "", image: false };
  let object;
  try {
    object = JSON.parse(rawObject);
  } catch {
    return { html: "", image: false };
  }

  const blocks = [];
  const seen = new Set();
  const images = [];
  const visit = (value) => {
    if (!value || typeof value !== "object") return;
    if (value.attr?.src) images.push(String(value.attr.src));
    if (typeof value.attr?.content === "string") {
      const content = value.attr.content.trim();
      const title = String(value.attr.title || "").trim();
      const key = `${title}\n${content}`.replace(/\s+/g, " ");
      if (content && !seen.has(key) && !(title === "內容" && content === title)) {
        seen.add(key);
        if (content === title && title) {
          blocks.push(`<h3>${escapeHtml(title)}</h3>`);
        } else if (/^\s*</.test(content)) {
          blocks.push(content);
        } else {
          blocks.push(`<p>${escapeHtml(content)}</p>`);
        }
      }
    }
    if (Array.isArray(value)) value.forEach(visit);
    else Object.entries(value).forEach(([key, child]) => {
      if (key !== "content") visit(child);
    });
  };
  visit(object);
  const imageSource = images.find((src) =>
    /\.(?:jpg|jpeg|png|gif|webp)(?:[?#]|$)/i.test(src)
    && !/(?:icon-|logo|bar-|whitewall|headtitle|appicon)/i.test(src),
  );
  return {
    html: `${imageSource ? imageSlotHtml({ source: imageSource, className: "product-image" }) : ""}${blocks.join("\n")}`,
    image: Boolean(imageSource),
    imageSource: imageSource || "",
  };
}

function readWordPressExport() {
  const records = [];
  for (const filePath of WORDPRESS_EXPORT_FILES) {
    if (!fs.existsSync(filePath)) continue;
    const xml = fs.readFileSync(filePath, "utf8");
    const items = [...xml.matchAll(/<item\b[\s\S]*?<\/item>/g)].map((match) => match[0]);
    const attachmentUrls = new Map();
    for (const item of items) {
      if (xmlValue(item, "wp:post_type") !== "attachment") continue;
      const id = xmlValue(item, "wp:post_id");
      const attachmentUrl = xmlValue(item, "wp:attachment_url");
      if (id && attachmentUrl) attachmentUrls.set(id, attachmentUrl);
    }
    for (const item of items) {
      const postType = xmlValue(item, "wp:post_type");
      if (!["post", "page", "portfolio"].includes(postType) || xmlValue(item, "wp:status") !== "publish") continue;
      const rawUrl = xmlValue(item, "link");
      const url = rawUrl.replace(/^http:\/\/(?:www\.)?sensen\.com\.tw/i, SOURCE_ORIGIN);
      if (!url || !isVisiblePage(url)) continue;
      const title = xmlValue(item, "title") || xmlValue(item, "wp:post_name") || "森森點心坊";
      const rawHtml = xmlValue(item, "content:encoded") || xmlValue(item, "description");
      const builder = postType === "post" ? { html: "", image: false } : builderHtmlFromItem(item);
      const html = (rawHtml || builder.html).replace(/<!--[\s\S]*?-->/g, "").trim();
      const hasThumbnail = /<wp:meta_key><!\[CDATA\[_thumbnail_id\]\]><\/wp:meta_key>[\s\S]*?<wp:meta_value><!\[CDATA\[\d+\]\]><\/wp:meta_value>/.test(item);
      const thumbnailId = xmlPostMeta(item, "_thumbnail_id");
      const thumbnailSource = thumbnailId ? attachmentUrls.get(thumbnailId) : "";
      const imageSource = thumbnailSource || builder.imageSource || firstImageSource(html);
      const imagePrefix = hasThumbnail && !html.includes("image-slot")
        ? imageSlotHtml({ source: imageSource, className: "product-image" })
        : "";
      const terms = [...item.matchAll(/<category(?:\s[^>]*)?>([\s\S]*?)<\/category>/g)]
        .map((term) => {
          const value = term[1].trim();
          const cdata = value.match(/^<!\[CDATA\[([\s\S]*)\]\]>$/);
          return cdata ? cdata[1] : decodeEntities(value);
        })
        .filter(Boolean);
      records.push({
        url,
        title,
        html: `${imagePrefix}${html}${terms.length ? `<p class="terms">${terms.map(escapeHtml).join(" / ")}</p>` : ""}`,
        imageSource,
        source: `wordpress-export-${postType}`,
        date: xmlValue(item, "wp:post_date") || xmlValue(item, "pubDate"),
      });
    }
  }
  return records;
}

function firecrawlMarkdownFileForUrl(url) {
  const parsed = new URL(url);
  const rawPath = parsed.pathname.replace(/\/+$/, "");
  const suffix = rawPath ? rawPath.replace(/\//g, "-") : "";
  return path.join(ROOT, ".firecrawl", `${parsed.hostname.replace(/^www\./, "")}${suffix}.md`);
}

function readSupplementalMarkdownPages() {
  const missingPages = fs.existsSync(MISSING_URLS_FILE)
    ? fs.readFileSync(MISSING_URLS_FILE, "utf8")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((url) => [url, firecrawlMarkdownFileForUrl(url)])
    : [];
  const sources = [...missingPages, ...EXTRA_MARKDOWN_PAGES.map(([url, file]) => [url, path.join(ROOT, ".firecrawl", file)])];
  return sources.map(([url, filePath]) => {
      if (!fs.existsSync(filePath)) return null;
      return {
        url,
        title: titleFromMarkdown(fs.readFileSync(filePath, "utf8")) || "森森點心坊",
        markdown: fs.readFileSync(filePath, "utf8"),
        source: "firecrawl-supplemental",
      };
    })
    .filter(Boolean);
}

function titleFromMarkdown(markdown) {
  const heading = markdown.match(/^#\s+(.+)$/m) || markdown.match(/^##\s+(.+)$/m);
  return heading ? heading[1].replace(/\[([^\]]+)\]\([^)]+\)/g, "$1").trim() : "";
}

function wpContentForItem(item) {
  const content = item.content?.rendered || "";
  const excerpt = item.excerpt?.rendered || "";
  const media = item._embedded?.["wp:featuredmedia"]?.[0];
  const terms = (item._embedded?.["wp:term"] || []).flat().map((term) => term.name).filter(Boolean);
  const pieces = [];

  if (media) {
    pieces.push(imageSlotHtml({ source: media.source_url, className: "product-image" }));
  }
  if (content.trim()) {
    pieces.push(content);
  } else if (excerpt.trim()) {
    pieces.push(excerpt);
  }
  if (terms.length) {
    pieces.push(`<p class="terms">${terms.map(escapeHtml).join(" / ")}</p>`);
  }
  return pieces.join("\n");
}

function imageSlotHtml({ source = "", label = "圖片預留位", className = "", useSourceWhenLocalMissing = false } = {}) {
  const classes = ["image-slot", className].filter(Boolean).join(" ");
  const sourceAttr = source ? ` data-image-source="${escapeAttr(source)}"` : "";
  // Vercel intentionally excludes the source image map and original images
  // from the upload. Resolve local image slots to their published WebP path
  // as a fallback so a clean Vercel build still emits an <img>, rather than
  // silently rendering the placeholder span.
  const localFile = localImageFile(source) || publishedWebpImageFile(source);
  const body = localFile
    ? `<img src="/images/${escapeAttr(localFile)}" alt="${escapeAttr(label)}">`
    : useSourceWhenLocalMissing && source
      ? `<img src="${escapeAttr(source)}" alt="${escapeAttr(label)}">`
    : `<span>${escapeHtml(label)}</span>`;
  return `<div class="${classes}"${sourceAttr}>${body}</div>`;
}

function publishedWebpImageFile(source) {
  const requested = String(source || "").split("#")[0];
  let decodedSource = requested;
  try { decodedSource = decodeURIComponent(requested); } catch {}
  if (decodedSource.includes("/首頁圖片-1.jpg")) return "photo-1-9.webp";
  if (decodedSource.includes("/森森首頁-2.jpg")) return "sensen-2.webp";
  if (decodedSource.endsWith("/home-service-3.jpg")) return "home-service-3.webp";
  if (!requested.startsWith("/images/")) return "";
  let localName = requested.slice("/images/".length).split("/").pop();
  try { localName = decodeURIComponent(localName); } catch {}
  if (!localName) return "";
  if (/\.webp$/i.test(localName)) return localName;
  const match = localName.match(/^(.*)\.(jpe?g|png)$/i);
  if (!match) return "";
  const base = match[1];
  const extension = match[2].toLowerCase().replace("jpeg", "jpg");
  const candidates = [`${base}.webp`, `${base}-${extension}.webp`];
  for (const candidate of candidates) {
    if (fs.existsSync(path.join(IMAGE_DATA_DIR, candidate))
      || fs.existsSync(path.join(OUT_DIR, "assets", "images", candidate))) return candidate;
  }
  // The homepage's published WebP assets are supplied separately during the
  // Vercel build, so allow the standard deterministic path when the ignored
  // source directory is not present locally in the build sandbox.
  return candidates[0];
}

function localImageFile(source) {
  if (!source || !fs.existsSync(IMAGE_MAP_FILE)) return "";
  try {
    const map = JSON.parse(fs.readFileSync(IMAGE_MAP_FILE, "utf8"));
    const requested = String(source).split("#")[0];
    const direct = map[requested] || map[String(source)];
    if (direct && fs.existsSync(path.join(IMAGE_DATA_DIR, direct))) return direct;

    // WordPress exports sometimes contain an already-local path instead of
    // the original URL. Preserve the downloaded asset in that case.
    const localPrefix = "/images/";
    if (requested.startsWith(localPrefix)) {
      const localName = decodeURIComponent(requested.slice(localPrefix.length)).split("/").pop();
      if (localName && fs.existsSync(path.join(IMAGE_DATA_DIR, localName))) return localName;
    }

    // Treat http/https and percent-encoded variants of the same WordPress
    // pathname as equivalent. This handles old content that mixes protocols
    // and HTML/XML exports that encode the filename differently.
    let requestedPath = "";
    try { requestedPath = decodeURIComponent(new URL(requested).pathname); } catch {}
    if (requestedPath) {
      for (const [url, filename] of Object.entries(map)) {
        try {
          if (decodeURIComponent(new URL(url).pathname) === requestedPath
            && fs.existsSync(path.join(IMAGE_DATA_DIR, filename))) return filename;
        } catch {}
      }
    }
    return "";
  } catch {
    return "";
  }
}

function firstImageSource(value) {
  const text = String(value || "");
  const markdown = text.match(/!\[[^\]]*\]\((https?:\/\/[^)]+)\)/i);
  if (markdown) return markdown[1];
  const html = text.match(/<img\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/i);
  return html ? html[1] : "";
}

function isVisiblePage(url) {
  try {
    const parsed = new URL(url);
    if (parsed.origin !== SOURCE_ORIGIN) return false;
    if (parsed.pathname.startsWith("/wp-json")) return false;
    if (parsed.pathname.includes("xmlrpc.php")) return false;
    if (parsed.pathname.includes("/feed")) return false;
    if (parsed.pathname.match(/\.(jpg|jpeg|png|gif|webp|pdf|zip|xml)$/i)) return false;
    return true;
  } catch {
    return false;
  }
}

function isLatestNewsPaginationPath(localPath) {
  return /^\/(?:最新消息|latest-news)\/page\/\d+$/i.test(localPath);
}

function localPathFromUrl(url) {
  const parsed = new URL(url);
  const pathname = decodeURI(parsed.pathname).replace(/\/+$/, "");
  return pathname || "/";
}

function htmlFileForLocalPath(localPath) {
  if (localPath === "/") return path.join(OUT_DIR, "index.html");
  const clean = localPath.replace(/^\/+/, "");
  return path.join(OUT_DIR, clean, "index.html");
}

function escapeXml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function writeSitemapXml() {
  if (!fs.existsSync(OUT_DIR)) return;
  const files = [];
  const visit = (directory) => {
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const filePath = path.join(directory, entry.name);
      if (entry.isDirectory()) visit(filePath);
      else if (entry.name === "index.html") files.push(filePath);
    }
  };
  visit(OUT_DIR);

  const urls = new Set();
  for (const filePath of files) {
    const html = fs.readFileSync(filePath, "utf8");
    if (/name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(html)) continue;
    const canonical = (html.match(/<link\s+rel=["']canonical["'][^>]*href=["']([^"']+)["']/i) || [])[1];
    if (!canonical) continue;
    try {
      const parsed = new URL(canonical);
      const localPath = localPathFromUrl(parsed.href);
      if (parsed.origin !== SOURCE_ORIGIN || SITEMAP_EXCLUDED_PATHS.has(localPath)) continue;
      urls.add(parsed.href);
    } catch {}
  }

  const body = [...urls]
    .sort((a, b) => a.localeCompare(b, "zh-Hant"))
    .map((url) => `  <url><loc>${escapeXml(url)}</loc></url>`)
    .join("\n");
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${body}
</urlset>
`;
  fs.writeFileSync(path.join(OUT_DIR, "sitemap.xml"), xml);
  const productPaths = [...urls]
    .map((url) => decodeURIComponent(new URL(url).pathname).replace(/\/+$/, ""))
    .filter((url) => url.startsWith("/product-item/"));
  fs.writeFileSync(path.join(ROOT, "seo-product-paths.js"), `module.exports = ${JSON.stringify(productPaths, null, 2)};\n`);
  console.log(`Wrote sitemap.xml with ${urls.size} URLs`);
}

function writeRobotsTxt() {
  if (!fs.existsSync(OUT_DIR)) return;
  fs.writeFileSync(path.join(OUT_DIR, "robots.txt"), ROBOTS_TXT);
  console.log("Wrote robots.txt");
}

function routeHref(urlOrPath) {
  try {
    const parsed = new URL(urlOrPath, SOURCE_ORIGIN);
    if (parsed.origin !== SOURCE_ORIGIN) return urlOrPath;
    const localPath = localPathFromUrl(parsed.href);
    if (localPath.startsWith("/author/")) return "/%e6%9c%80%e6%96%b0%e6%b6%88%e6%81%af/";
    if (localPath === "/頂家彌月/彌月試吃申請") return "/%e9%a0%82%e5%ae%b6%e5%bd%8c%e6%9c%88/taste_apply/";
    if (localPath.startsWith("/wp-content/")) return "#";
    return localPath;
  } catch {
    return urlOrPath;
  }
}

function titleFromPage(page) {
  return page.title || page.metadata?.title || "森森點心坊";
}

function pageTitleFor(page, localPath) {
  if (localPath === "/404-error") return "找不到頁面 – 森森點心坊";
  if (localPath === PRODUCT_INTRO_PATH) return "線上商城 – 森森點心坊";
  if (localPath === BIRTHDAY_CAKE_PATH) return BIRTHDAY_CAKE_PAGE_TITLE;
  if (localPath === "/頂家彌月") return "頂家彌月專區 – 森森點心坊";
  if (localPath === BOSTON_PIE_PATH) return "彌月禮盒 – 森森點心坊";
  if (localPath === LONG_CAKE_PATH) return "彌月長條蛋糕 – 森森點心坊";
  if (localPath === ONLINE_LONG_CAKE_PATH) return "長條蛋糕 – 森森點心坊";
  if (localPath === ONLINE_TEA_PARTY_PATH) return "點心餐盒 – 森森點心坊";
  if (localPath === TEA_PARTY_PATH) return "酒會與茶會點心 – 森森點心坊";
  return titleFromPage(page);
}

function uniquePageTitle(title, localPath, duplicatedTitles) {
  if (localPath === "/最新消息") return "最新消息 – 森森點心坊";
  if (!duplicatedTitles.has(title)) return title;
  const routeLabel = decodeURI(localPath).replace(/^\/+|\/+$/g, "").replace(/\//g, " › ") || "首頁";
  const cleanTitle = String(title).replace(/\s*[–|-]\s*森森點心坊\s*$/i, "").trim() || "森森點心坊";
  return `${cleanTitle}｜${routeLabel} – 森森點心坊`;
}

function markdownFromPage(page) {
  return page.markdown || page.content || page.text || "";
}

function readableContentLength(value, isMarkdown = false) {
  let content = String(value || "");
  if (isMarkdown) {
    content = stripNoise(content).split(/\nShare\b/i)[0];
    content = content
      .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
      .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1");
  } else {
    content = stripTags(content);
  }
  return content
    .replace(/https?:\/\/\S+/g, "")
    .replace(/[\s*_`#|\\]+/g, "")
    .length;
}

function contentScore(page) {
  return Math.max(
    readableContentLength(markdownFromPage(page), true),
    readableContentLength(page.html, false),
  );
}

function mergePage(existing, incoming) {
  if (!existing) return incoming;
  const better = contentScore(incoming) > contentScore(existing) ? incoming : existing;
  const other = better === incoming ? existing : incoming;
  return {
    ...other,
    ...better,
    title: titleFromPage(better) || titleFromPage(other),
    url: better.url || other.url,
    markdown: markdownFromPage(better),
    html: better.html || "",
    source: better.source || other.source,
  };
}

function stripNoise(markdown) {
  const primaryHeading = markdown.search(/^#\s+.+$/m);
  const content = primaryHeading > 0 ? markdown.slice(primaryHeading) : markdown;
  return content
    .replace(/\[mobile menu\]\([^)]+\)/gi, "")
    .replace(/\[previous slide\]\([^)]+\)/gi, "")
    .replace(/\[next slide\]\([^)]+\)/gi, "")
    .replace(/\[Toggle submenu\]\([^)]+\)/gi, "")
    .replace(/\[menu close icon\]\([^)]+\)/gi, "")
    .replace(/\[Back to top icon\]\([^)]+\)/gi, "")
    .replace(/Do you like it\?\s*\[[^\]]*\]\([^)]+\)/gi, "")
    .replace(/\nFacebook\s*\n[\s\S]*$/i, "")
    .replace(/\n©\s*2018[\s\S]*$/i, "")
    .replace(/reCAPTCHA[\s\S]*$/i, "")
    .trim();
}

function inlineMarkdown(text) {
  const links = [];
  const source = String(text).replace(/\[([^\]]+)\]\(([^)]+)\)/g, (match, label, target) => {
    const href = target.replace(/\s+["'][^"']*["']\s*$/, "").trim();
    const cleanLabel = label.replace(/!\[[^\]]*\]\([^)]+\)/g, "").trim() || "更多";
    const token = `\u0000${links.length}\u0000`;
    links.push(/\.(?:jpg|jpeg|png|gif|webp)(?:\?|#|$)/i.test(href)
      ? escapeHtml(cleanLabel)
      : `<a href="${escapeAttr(routeHref(href))}">${escapeHtml(cleanLabel)}</a>`);
    return token;
  });
  return escapeHtml(source)
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>")
    .replace(/\u0000(\d+)\u0000/g, (match, index) => links[Number(index)]);
}

function markdownToHtml(markdown) {
  const lines = stripNoise(markdown).split(/\r?\n/);
  const blocks = [];
  let paragraph = [];
  let list = [];
  let imageSlots = [];

  function flushParagraph() {
    if (!paragraph.length) return;
    blocks.push(`<p>${inlineMarkdown(paragraph.join(" "))}</p>`);
    paragraph = [];
  }

  function flushList() {
    if (!list.length) return;
    blocks.push(`<ul>${list.map((item) => `<li>${inlineMarkdown(item)}</li>`).join("")}</ul>`);
    list = [];
  }

  function flushImages() {
    if (!imageSlots.length) return;
    blocks.push(`<div class="image-grid">${imageSlots.map((source) => imageSlotHtml({ source })).join("")}</div>`);
    imageSlots = [];
  }

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushParagraph();
      flushList();
      continue;
    }

    const image = line.match(/^!\[[^\]]*\]\((https?:\/\/[^)]+)\)/)
      || line.match(/^\[!\[[^\]]*\]\((https?:\/\/[^)]+)\)\]\((?:https?:\/\/[^)]+)\)/);
    if (image && /\.(jpg|jpeg|png|gif|webp)(\?|#|$)/i.test(image[1])) {
      flushParagraph();
      flushList();
      if (/\/((icon|bar|whitewall|home-icon)[^/]*)\.(jpg|jpeg|png|gif|webp)/i.test(image[1])) {
        flushImages();
        const localFile = localImageFile(image[1]);
        blocks.push(`<div class="image-icon-slot" data-image-source="${escapeAttr(image[1])}">${localFile ? `<img src="/images/${escapeAttr(localFile)}" alt="圖片預留位">` : "<span>圖片預留位</span>"}</div>`);
      } else {
        imageSlots.push(image[1]);
      }
      continue;
    }

    flushImages();

    if (/^(?:\*\s*){3,}$/.test(line) || /^-{3,}$/.test(line)) {
      flushParagraph();
      flushList();
      blocks.push("<hr>");
      continue;
    }

    const heading = line.match(/^(#{1,6})\s+(.+)$/);
    if (heading) {
      flushParagraph();
      flushList();
      const level = Math.min(heading[1].length + 1, 5);
      blocks.push(`<h${level}>${inlineMarkdown(heading[2])}</h${level}>`);
      continue;
    }

    const listItem = line.match(/^[-*]\s+(.+)$/);
    if (listItem) {
      flushParagraph();
      list.push(listItem[1]);
      continue;
    }

    paragraph.push(line);
  }

  flushParagraph();
  flushList();
  flushImages();
  return blocks.join("\n");
}

function createIndex(pages) {
  const groups = new Map();
  for (const page of pages) {
    const localPath = localPathFromUrl(page.url);
    const first = localPath.split("/").filter(Boolean)[0] || "首頁";
    if (!groups.has(first)) groups.set(first, []);
    groups.get(first).push(page);
  }

  return [...groups.entries()].map(([group, items]) => `
    <section class="directory-group">
      <h2>${escapeHtml(decodeURIComponent(group))}</h2>
      <div class="directory-grid">
        ${items.map((page) => `<a class="directory-card" href="${escapeAttr(localPathFromUrl(page.url))}">
          <span>${escapeHtml(titleFromPage(page))}</span>
          <small>${escapeHtml(decodeURI(localPathFromUrl(page.url)))}</small>
        </a>`).join("")}
      </div>
    </section>`).join("");
}

function seoDescription(title, pathLabel, isHome) {
  if (isHome) return "森森點心坊提供生日蛋糕、彌月禮盒、伴手禮、冷凍麵包與飲品，分享新鮮、健康、美味的幸福滋味。";
  const cleanTitle = String(title || "森森點心坊").replace(/\s+[–|-]\s+森森點心坊$/, "").trim();
  if (pathLabel === "/最新消息") return "掌握森森點心坊最新消息、季節限定商品、新品上市與門市活動資訊。";
  if (pathLabel === "/產品介紹") return "瀏覽森森點心坊線上商城，選購生日蛋糕、彌月禮盒、伴手禮、冷凍麵包與點心。";
  if (pathLabel === "/門市資訊") return "查看森森點心坊高雄門市地址、電話、營業時間與交通資訊。";
  if (pathLabel === "/常見問題") return "查看森森點心坊訂購、取貨、付款、配送與彌月試吃的常見問題。";
  if (pathLabel === "/購物須知") return "查看森森點心坊購買前須知、退換貨規範與相關法規依據。";
  if (pathLabel === "/關於森森") return "認識森森點心坊的品牌故事、烘焙理念與新鮮美味的點心服務。";
  if (/^\/(?:最新消息|latest-news)\//.test(pathLabel)) return `閱讀森森點心坊「${cleanTitle}」的活動與產品消息。`;
  if (/^\/new-arrival\//.test(pathLabel)) return `認識森森點心坊新品「${cleanTitle}」，查看產品特色與訂購資訊。`;
  if (/^\/sensen-coffee\//.test(pathLabel)) return `查看森森點心坊飲品「${cleanTitle}」的產品資訊與門市服務。`;
  if (/產品介紹|蛋糕|禮盒|麵包|伴手禮|咖啡|飲品|product-item|頂家彌月/.test(pathLabel)) return `探索森森點心坊的${cleanTitle}，查看商品特色、規格與訂購資訊。`;
  if (/聯絡我們|contact/.test(pathLabel)) return "聯絡森森點心坊，洽詢商品訂購、門市服務、彌月禮盒與茶會點心需求。";
  return `${cleanTitle}｜森森點心坊提供新鮮、健康、美味的烘焙點心與貼心服務。`;
}

const JSON_LD_ORGANIZATION_ID = `${SOURCE_ORIGIN}/#organization`;
const JSON_LD_WEBSITE_ID = `${SOURCE_ORIGIN}/#website`;
const JSON_LD_BAKERY_ID = `${SOURCE_ORIGIN}/#bakery`;
const JSON_LD_STORE_LOCATIONS = [
  { id: "chenghe", name: "澄和店", image: "/images/store-1.webp", address: "高雄市三民區澄和路78號", phone: "07-3816662", hours: "10:00-22:00", map: "https://goo.gl/maps/WQFSnvZ8iP22" },
  { id: "xinfu", name: "新富店", image: "/images/store-2.webp", address: "高雄市鳳山區新富路276號", phone: "07-7675992", hours: "08:00-22:30", map: "https://goo.gl/maps/EZFqqQPeh6z" },
  { id: "boai", name: "博愛店", image: "/images/store-3.webp", address: "高雄市三民區博愛路219號", phone: "07-7993070", hours: "07:30-22:30", map: "https://goo.gl/maps/rYLh32wnRdm" },
  { id: "wenlong", name: "文龍店", image: "/images/store-4.webp", address: "高雄市鳳山區文龍東路336號", phone: "07-7335812", hours: "12:30-21:30", map: "https://goo.gl/maps/5hoEqTmHsuF2" },
];

function absoluteSiteUrl(value) {
  if (!value) return "";
  try {
    return new URL(String(value), SOURCE_ORIGIN).href;
  } catch {
    return "";
  }
}

function schemaPageName(title) {
  return String(title || "森森點心坊")
    .replace(/\s+[–|-]\s+森森點心坊$/, "")
    .replace(/｜森森點心坊$/, "")
    .trim();
}

function htmlAttributeValue(html, attribute) {
  const match = String(html || "").match(new RegExp(`${attribute}\\s*=\\s*["']([^"']*)["']`, "i"));
  return match ? decodeEntities(match[1]) : "";
}

function htmlDataText(html, attribute) {
  const match = String(html || "").match(new RegExp(`${attribute}\\b[^>]*>([^<]*)<`, "i"));
  return match ? stripTags(match[1]) : "";
}

function jsonLdScript(data) {
  const serialized = JSON.stringify(data)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026");
  return `<script type="application/ld+json">${serialized}</script>`;
}

function jsonLdStore(store) {
  return {
    "@type": "Bakery",
    "@id": `${SOURCE_ORIGIN}/門市資訊/#${store.id}`,
    name: `森森點心坊${store.name}`,
    image: absoluteSiteUrl(store.image),
    url: `${SOURCE_ORIGIN}/門市資訊/`,
    telephone: store.phone,
    address: { "@type": "PostalAddress", streetAddress: store.address, addressLocality: "高雄市", addressCountry: "TW" },
    openingHours: `Mo-Su ${store.hours}`,
    hasMap: store.map,
    parentOrganization: { "@id": JSON_LD_ORGANIZATION_ID },
  };
}

function structuredDataForPage({ title, pathLabel, canonical, description, isHome = false, isProduct = false, content = "" }) {
  const localPath = String(pathLabel || "/").replace(/\/$/, "") || "/";
  if (SITEMAP_EXCLUDED_PATHS.has(localPath) || /^\/(?:admin|customer|cart|checkout|orders)(?:\/|$)/i.test(localPath) || localPath === "/404-error" || localPath === "/最新消息文章") return "";

  const pageName = schemaPageName(title);
  const graph = [];
  const organization = {
    "@type": "Organization",
    "@id": JSON_LD_ORGANIZATION_ID,
    name: "森森點心坊",
    url: SOURCE_ORIGIN,
    logo: absoluteSiteUrl("/images/logo.webp"),
    sameAs: ["https://www.facebook.com/sensenbakery/"],
  };
  const website = {
    "@type": "WebSite",
    "@id": JSON_LD_WEBSITE_ID,
    url: `${SOURCE_ORIGIN}/`,
    name: "森森點心坊",
    publisher: { "@id": JSON_LD_ORGANIZATION_ID },
    inLanguage: "zh-Hant",
  };

  if (isHome) {
    graph.push(organization, website, {
      "@type": "Bakery",
      "@id": JSON_LD_BAKERY_ID,
      name: "森森點心坊",
      url: `${SOURCE_ORIGIN}/`,
      image: absoluteSiteUrl("/images/logo.webp"),
      telephone: "07-3816662",
      priceRange: "$$",
      servesCuisine: ["蛋糕", "麵包", "中式點心"],
      address: { "@type": "PostalAddress", addressLocality: "高雄市", addressCountry: "TW" },
      department: JSON_LD_STORE_LOCATIONS.map(jsonLdStore),
      parentOrganization: { "@id": JSON_LD_ORGANIZATION_ID },
    }, {
      "@type": "WebPage",
      "@id": `${canonical}#webpage`,
      url: canonical,
      name: pageName,
      description,
      isPartOf: { "@id": JSON_LD_WEBSITE_ID },
      about: { "@id": JSON_LD_BAKERY_ID },
      inLanguage: "zh-Hant",
    });
    return jsonLdScript({ "@context": "https://schema.org", "@graph": graph });
  }

  const webpage = {
    "@type": "WebPage",
    "@id": `${canonical}#webpage`,
    url: canonical,
    name: pageName,
    description,
    isPartOf: { "@id": JSON_LD_WEBSITE_ID },
    about: { "@id": JSON_LD_ORGANIZATION_ID },
    inLanguage: "zh-Hant",
  };
  graph.push(organization, website, webpage);

  if (isProduct) {
    graph.push({
      "@type": "Product",
      "@id": `${canonical}#product`,
      name: pageName,
      description,
      url: canonical,
    });
    // Price, availability and current images come from D1 in the browser.
  } else if (/^\/(?:最新消息|latest-news)\//i.test(localPath)) {
    graph.push({
      "@type": "Article",
      "@id": `${canonical}#article`,
      headline: pageName,
      description,
      mainEntityOfPage: { "@id": `${canonical}#webpage` },
      author: { "@id": JSON_LD_ORGANIZATION_ID },
      publisher: { "@id": JSON_LD_ORGANIZATION_ID },
      inLanguage: "zh-Hant",
    });
  }

  if (localPath === "/門市資訊") {
    graph.push({
      "@type": "ItemList",
      "@id": `${canonical}#stores`,
      name: "森森點心坊高雄門市",
      itemListElement: JSON_LD_STORE_LOCATIONS.map((store, index) => ({ "@type": "ListItem", position: index + 1, item: jsonLdStore(store) })),
    });
  }

  const breadcrumbItems = [{ "@type": "ListItem", position: 1, name: "首頁", item: `${SOURCE_ORIGIN}/` }];
  const segments = localPath.split("/").filter(Boolean);
  if (localPath.startsWith("/product-item/") && segments.length === 2) {
    breadcrumbItems.push({ "@type": "ListItem", position: 2, name: "產品介紹", item: `${SOURCE_ORIGIN}/${encodeURI("產品介紹")}/` });
    breadcrumbItems.push({ "@type": "ListItem", position: 3, name: pageName, item: canonical });
  } else {
    let accumulatedPath = "";
    segments.forEach((segment, index) => {
      accumulatedPath += `/${segment}`;
      const name = index === segments.length - 1 ? pageName : decodeURIComponent(segment);
      breadcrumbItems.push({ "@type": "ListItem", position: index + 2, name, item: `${SOURCE_ORIGIN}${encodeURI(accumulatedPath)}/` });
    });
  }
  graph.push({ "@type": "BreadcrumbList", "@id": `${canonical}#breadcrumb`, itemListElement: breadcrumbItems });
  return jsonLdScript({ "@context": "https://schema.org", "@graph": graph });
}

function normalizeHeadingStructure(content, localPath) {
  if (localPath === "/") {
    return `<h1 class="site-sr-only">森森點心坊｜高雄蛋糕、伴手禮與彌月禮盒</h1>${content}`;
  }
  if (["/customer", "/customer/admin", "/customer/admin/register", "/customer/admin/backup"].includes(localPath)) {
    return `<h1 class="site-sr-only">森森點心坊會員中心</h1>${content.replace(/<h1\b/g, "<h2").replace(/<\/h1>/g, "</h2>")}`;
  }
  return content;
}

function layout({ title, pathLabel, content, isHome = false, isAbout = false, isEmeraldLysk = false, isCakeProduct = false, isBeanTartProduct = false, isSouvenirProduct = false, isLongCakeProduct = false, isTopHouseProduct = false, heroCategoryLabel = "所有蛋糕, 生日蛋糕", hasBrandedHero = false, heroSource = "/images/headtitle-bg2.jpg", showHero = true }) {
  const checkoutStyle = pathLabel === "/checkout" ? `<link rel="stylesheet" href="${CHECKOUT_CSS_URL}">` : "";
  const normalizedPath = pathLabel === "/" ? "/" : `/${String(pathLabel || "").replace(/^\/+|\/+$/g, "")}/`;
  const canonical = `${SOURCE_ORIGIN}${encodeURI(normalizedPath)}`;
  const description = seoDescription(title, normalizedPath.replace(/\/$/, "") || "/", isHome);
  const normalizedLocalPath = normalizedPath.replace(/\/$/, "") || "/";
  const privatePage = /^\/(?:admin|customer|cart|checkout|orders)(?:\/|$)/i.test(normalizedPath)
    || normalizedPath === "/最新消息文章/"
    || normalizedPath === "/404-error/"
    || SITEMAP_EXCLUDED_PATHS.has(normalizedLocalPath);
  const robotsMeta = privatePage ? '<meta name="robots" content="noindex, nofollow">' : '<meta name="robots" content="index, follow">';
  const isBirthdayCakePage = pathLabel === BIRTHDAY_CAKE_PATH || (title.includes("生日蛋糕") && title.includes("DM"));
  const isBirthdayCakeProduct = isCakeProduct && String(heroCategoryLabel || "").includes("生日蛋糕");
  const isStructuredProductPage = isEmeraldLysk || isCakeProduct || isBeanTartProduct || isSouvenirProduct || isTopHouseProduct
    || normalizedLocalPath.startsWith("/product-item/")
    || normalizedLocalPath.startsWith(`${TOP_HOUSE_PRODUCT_PATH_PREFIX}/`);
  const structuredData = structuredDataForPage({
    title,
    pathLabel: normalizedLocalPath,
    canonical,
    description,
    isHome,
    isProduct: isStructuredProductPage,
    content,
  });
  const productPurchaseScript = isEmeraldLysk || isCakeProduct || isBeanTartProduct || isSouvenirProduct || isTopHouseProduct
    ? `<script src="${isBostonFlavorProductPath(normalizedLocalPath) ? BOSTON_PRODUCT_DETAIL_SCRIPT_URL : PRODUCT_DETAIL_SCRIPT_URL}"></script>`
    : '';
  const topHousePurchaseScript = TOP_HOUSE_PAGE_PATHS.has(pathLabel)
    ? '<script src="/assets/top-house-purchase.js"></script>'
    : '';
  const topHousePriceSyncScript = TOP_HOUSE_PAGE_PATHS.has(pathLabel)
    ? `<script src="${STOREFRONT_PRODUCTS_SCRIPT_URL}"></script>`
    : '';
  const purchaseScripts = [productPurchaseScript, topHousePurchaseScript, topHousePriceSyncScript].filter(Boolean).join('\n  ');
  const productSearchPathMap = storefrontProductPathMap({ includeTopHouseProducts: true });
  const productSearchMarkup = `<div class="site-search-overlay" data-site-search data-site-search-paths="${escapeAttr(JSON.stringify(productSearchPathMap))}" hidden><div class="site-search-panel" role="dialog" aria-modal="true" aria-labelledby="site-search-title"><button class="site-search-close" type="button" data-site-search-close aria-label="關閉找商品">×</button><form class="site-search-form" data-site-search-form><label id="site-search-title" for="site-search-input">找商品</label><div class="site-search-input-row"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"></circle><path d="m16 16 5 5"></path></svg><input id="site-search-input" data-site-search-input type="search" placeholder="輸入商品名稱" autocomplete="off"></div></form><p class="site-search-hint">輸入商品名稱，快速找到想要的商品。</p><div class="site-search-results" data-site-search-results><p class="site-search-empty">輸入商品名稱開始搜尋。</p></div></div></div>`;
  const productSearchScript = `<script>
  (() => {
    const overlay = document.querySelector('[data-site-search]');
    const input = overlay?.querySelector('[data-site-search-input]');
    const form = overlay?.querySelector('[data-site-search-form]');
    const results = overlay?.querySelector('[data-site-search-results]');
    const closeButton = overlay?.querySelector('[data-site-search-close]');
    const triggers = document.querySelectorAll('[data-site-search-open]');
    if (!overlay || !input || !form || !results || !triggers.length) return;
    const productPathMap = (() => {
      try { return JSON.parse(overlay.dataset.siteSearchPaths || '{}'); } catch { return {}; }
    })();
    let products = [];
    let loaded = false;
    const escapeHtml = value => String(value ?? '').replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]));
    const normalizeTitle = value => String(value || '').replace(/<br\\s*\\/?\\s*>/gi, '').replace(/\\s+/g, '').replace(/[（(]季節限定[）)]/g, '（季節限定）');
    const canonicalPath = value => {
      const path = String(value || '');
      return ({
        '/product-item/法式蝶蝨酥-1657': '/product-item/法式蝴蝶酥-1657',
        '/product-item/rose-salt-egg-yolk-gift': '/product-item/玫瑰鹽蛋黃酥禮盒',
      })[path.replace(/\\/$/, '')] || path;
    };
    const detailPath = product => canonicalPath(productPathMap[product.id] || productPathMap[normalizeTitle(product.title)] || product.url || '/product-item/' + encodeURIComponent(product.id || '') + '/');
    const imagePath = value => {
      const image = String(value || '/images/icon-cake.png');
      return image.startsWith('/assets/images/') ? '/images/' + image.slice('/assets/images/'.length) : image;
    };
    const productPrice = product => {
      const amount = Number(product.priceValue || String(product.price || '').replace(/[^0-9.]/g, '')) || 0;
      return amount > 0 ? 'NT$' + amount.toLocaleString('zh-TW') : '價格洽詢';
    };
    const render = () => {
      const query = input.value.trim().toLocaleLowerCase();
      if (!query) {
        results.innerHTML = '<p class="site-search-empty">輸入商品名稱開始搜尋。</p>';
        return;
      }
      const matches = products.filter(product => (String(product.title || '') + ' ' + String(product.cat || '')).toLocaleLowerCase().includes(query)).slice(0, 12);
      if (!matches.length) {
        results.innerHTML = '<p class="site-search-empty">找不到符合的商品，請換個關鍵字。</p>';
        return;
      }
      results.innerHTML = matches.map(product => {
        const title = escapeHtml(product.title || '商品');
        const href = escapeHtml(detailPath(product));
        return '<a class="site-search-result" href="' + href + '"><img src="' + escapeHtml(imagePath(product.img || product.image)) + '" alt="' + title + '" loading="lazy"><span><strong>' + title + '</strong><small>' + escapeHtml(productPrice(product)) + '</small></span></a>';
      }).join('');
    };
    const loadProducts = async () => {
      if (loaded) return;
      try {
        const allProducts = [];
        let page = 1;
        let totalPages = 1;
        do {
          const response = await fetch('/api/products?page=' + page + '&pageSize=100', { cache: 'no-store', headers: { Accept: 'application/json' } });
          const data = await response.json().catch(() => ({}));
          if (!response.ok) throw new Error(data.error || '商品資料暫時無法載入。');
          allProducts.push(...(Array.isArray(data.products) ? data.products : []));
          totalPages = Math.max(1, Number(data.pagination?.totalPages || 1));
          page += 1;
        } while (page <= totalPages);
        products = allProducts.filter(product => product.published !== false);
        loaded = true;
      } catch (error) {
        results.innerHTML = '<p class="site-search-empty">' + escapeHtml(error.message || '商品資料暫時無法載入。') + '</p>';
      }
    };
    const close = () => {
      overlay.hidden = true;
      document.body.classList.remove('site-search-open');
    };
    const open = async () => {
      overlay.hidden = false;
      document.body.classList.add('site-search-open');
      input.focus();
      await loadProducts();
      render();
    };
    triggers.forEach(trigger => trigger.addEventListener('click', open));
    closeButton.addEventListener('click', close);
    form.addEventListener('submit', event => { event.preventDefault(); render(); });
    input.addEventListener('input', render);
    overlay.addEventListener('click', event => { if (event.target === overlay) close(); });
    document.addEventListener('keydown', event => { if (event.key === 'Escape' && !overlay.hidden) close(); });
  })();
  </script>`;
  const nav = NAV_ITEMS.map(([label, href]) => {
    const children = NAV_CHILDREN.get(label) || [];
    const childMenu = children.length
      ? `<div class="submenu">${children.map(([childLabel, childHref]) => {
        const external = /^https?:\/\//i.test(childHref);
        return `<a href="${escapeAttr(childHref)}"${external ? ' target="_blank" rel="noreferrer"' : ""}>${escapeHtml(childLabel)}</a>`;
      }).join("")}</div>`
      : "";
    const parentAttrs = children.length ? ' aria-haspopup="true" aria-expanded="false"' : "";
    return `<div class="menu-item"><a href="${href}"${parentAttrs}>${label}${children.length ? " <span class=\"menu-arrow\">⌄</span>" : ""}</a>${childMenu}</div>`;
  }).join("");
  const heroImage = hasBrandedHero
    ? imageSlotHtml({ source: heroSource, label: "頁首背景圖片", useSourceWhenLocalMissing: true })
    : `<div class="image-slot"><span>頁首圖片預留位</span></div>`;
  const heroTitle = title.replace(/\s+–\s+森森點心坊$/, "");
  const heroTitleHtml = isBirthdayCakePage
    ? `<a class="cake-hero-scroll" href="#cake-dm">${escapeHtml(heroTitle)}</a>`
    : escapeHtml(heroTitle);
  const hero = isHome || !showHero ? "" : (isEmeraldLysk || isCakeProduct || isBeanTartProduct || isSouvenirProduct || isTopHouseProduct)
    ? `<section class="page-hero product-detail-hero${isBeanTartProduct ? " bean-tart-hero" : ""}${isBirthdayCakeProduct ? " birthday-cake-product-hero" : ""}${isLongCakeProduct ? " long-cake-product-hero" : ""}${isTopHouseProduct ? " top-house-product-hero" : ""}">
      <div class="hero-banner"><div class="image-slot"><span>頁首背景圖片</span></div><div class="hero-banner-title"><h1 data-product-hero-title${isTopHouseProduct ? ` data-top-house-hero-title="${escapeAttr(topHouseHeroTitleForPath(pathLabel))}"` : ""}>${escapeHtml(productDetailTitleForPath(pathLabel) === "商品" ? String(title).replace(/\s+[–|-]\s+森森點心坊\s*$/i, "") : productDetailTitleForPath(pathLabel))}</h1>${isBeanTartProduct || isSouvenirProduct || isBirthdayCakeProduct || isLongCakeProduct || isTopHouseProduct ? '' : '<p data-product-hero-category>產品介紹</p>'}</div></div>
    </section>`
    : `<section class="page-hero${hasBrandedHero ? " about-hero" : ""}">
      <div class="hero-banner">${heroImage}<div class="hero-banner-title"><p>${escapeHtml(pathLabel)}</p><h1>${heroTitleHtml}</h1></div></div>
    </section>`;
  const homeScript = isHome ? `<script>
(() => {
  const carousel = document.querySelector("[data-home-carousel]");
  if (!carousel) return;
  const track = carousel.querySelector(".carousel-track");
  const slides = [...track.querySelectorAll("[data-carousel-slide]")];
  const dots = [...document.querySelectorAll("[data-carousel-dot]")];
  const previous = carousel.querySelector("[data-carousel-previous]");
  const next = carousel.querySelector("[data-carousel-next]");
  if (slides.length < 2) return;
  const slideCount = slides.length;
  const firstClone = slides[0].cloneNode(true);
  const lastClone = slides[slideCount - 1].cloneNode(true);
  [firstClone, lastClone].forEach((slide) => {
    slide.classList.remove("is-active");
    slide.removeAttribute("data-carousel-slide");
    slide.setAttribute("aria-hidden", "true");
  });
  track.appendChild(firstClone);
  track.insertBefore(lastClone, slides[0]);
  let current = 0;
  let timer;
  let isMoving = false;
  const normalized = (index) => (index + slideCount) % slideCount;
  const setTransition = (enabled) => {
    track.style.transition = enabled ? "" : "none";
  };
  const setPosition = (index) => {
    track.style.transform = "translateX(-" + ((index + 1) * 100) + "%)";
  };
  const updateState = (index) => {
    const active = normalized(index);
    slides.forEach((slide, i) => slide.classList.toggle("is-active", i === active));
    dots.forEach((dot, i) => {
      dot.classList.toggle("is-active", i === active);
      dot.setAttribute("aria-selected", i === active ? "true" : "false");
    });
  };
  const jumpTo = (index) => {
    current = index;
    setTransition(false);
    setPosition(current);
    updateState(current);
    track.getBoundingClientRect();
    setTransition(true);
  };
  const show = (index) => {
    if (isMoving) return;
    isMoving = true;
    current = index;
    setTransition(true);
    setPosition(current);
    updateState(current);
  };
  track.addEventListener("transitionend", (event) => {
    if (event.target !== track || event.propertyName !== "transform") return;
    if (current >= slideCount) jumpTo(0);
    if (current < 0) jumpTo(slideCount - 1);
    isMoving = false;
  });
  const restart = () => {
    window.clearInterval(timer);
    timer = window.setInterval(() => show(current + 1), 5000);
  };
  previous?.addEventListener("click", () => { show(current - 1); restart(); });
  next?.addEventListener("click", () => { show(current + 1); restart(); });
  dots.forEach((dot, i) => dot.addEventListener("click", () => {
    if (current === slideCount - 1 && i === 0) show(slideCount);
    else if (current === 0 && i === slideCount - 1) show(-1);
    else show(i);
    restart();
  }));
  carousel.addEventListener("mouseenter", () => window.clearInterval(timer));
  carousel.addEventListener("mouseleave", restart);
  jumpTo(0);
  restart();
})();
</script>` : "";
  return `<!doctype html>
<html lang="zh-Hant">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeAttr(description)}">
  <link rel="canonical" href="${escapeAttr(canonical)}">
  ${robotsMeta}
  <meta property="og:locale" content="zh_TW">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="森森點心坊">
  <meta property="og:title" content="${escapeAttr(title)}">
  <meta property="og:description" content="${escapeAttr(description)}">
  <meta property="og:url" content="${escapeAttr(canonical)}">
  <meta property="og:image" content="${escapeAttr(SOCIAL_IMAGE_URL)}">
  <meta property="og:image:secure_url" content="${escapeAttr(SOCIAL_IMAGE_URL)}">
  <meta property="og:image:type" content="image/webp">
  <meta property="og:image:alt" content="森森點心坊">
  <meta name="twitter:card" content="summary">
  <meta name="twitter:title" content="${escapeAttr(title)}">
  <meta name="twitter:description" content="${escapeAttr(description)}">
  <meta name="twitter:image" content="${escapeAttr(SOCIAL_IMAGE_URL)}">
  <meta name="twitter:image:alt" content="森森點心坊">
  <link rel="icon" type="image/jpeg" href="/assets/images/sensen-favicon.jpg">
  <link rel="apple-touch-icon" href="/assets/images/sensen-favicon.jpg">
  ${structuredData}
  <link rel="stylesheet" href="${SITE_CSS_URL}">
  ${checkoutStyle}
</head>
<body>
  <header class="site-header">
    <div class="site-announcement" data-site-announcement aria-label="購物公告" aria-live="polite">
      <span data-site-announcement-message>所有產品運費另計</span>
    </div>
    <nav class="nav" aria-label="主選單">
      <a class="brand" href="/" aria-label="森森點心坊首頁"><img class="brand-logo" src="/images/logo.png" alt="森森點心坊 SenSen Bakery"></a>
      <button class="menu-toggle" type="button" aria-expanded="false" aria-controls="site-menu" aria-label="開啟主選單"><span></span><span></span><span></span></button>
      <div class="menu" id="site-menu">${nav}<div class="mobile-nav-actions" aria-label="森森功能">
        <button class="mobile-nav-action" type="button" data-site-search-open aria-label="找商品"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"></circle><path d="m16 16 5 5"></path></svg><span>找商品</span></button>
        <a class="mobile-nav-action" href="/customer/admin/" aria-label="客戶後台"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5"></circle><path d="M5 20c.8-3.3 3.1-5 7-5s6.2 1.7 7 5"></path></svg><span>客戶後台</span></a>
        <a class="mobile-nav-action" href="/admin/" aria-label="員工後台"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="2"></rect><path d="M8 9h8M8 13h5M8 17h3"></path></svg><span>員工後台</span></a>
      </div><a class="mobile-menu-social" href="https://www.facebook.com/sensenbakery/" target="_blank" rel="noreferrer" aria-label="Facebook">f</a></div>
      <div class="nav-actions" aria-label="森森會員功能">
        <button class="nav-action" type="button" data-site-search-open aria-label="找商品"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.8" cy="10.8" r="6.8"></circle><path d="m16 16 5 5"></path></svg></button>
        <a class="nav-action" href="/customer/admin/" aria-label="客戶後台"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="3.5"></circle><path d="M5 20c.8-3.3 3.1-5 7-5s6.2 1.7 7 5"></path></svg></a>
        <button class="nav-action cart-trigger" type="button" aria-controls="sensen-cart-drawer" aria-expanded="false" aria-label="購物車"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 4h2l2.1 10.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 1.9-1.4L20 8H6"></path><circle cx="10" cy="20" r="1"></circle><circle cx="17" cy="20" r="1"></circle></svg><span class="cart-count" aria-live="polite">0</span></button>
        <a class="nav-action" href="/admin/" aria-label="員工後台"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="2"></rect><path d="M8 9h8M8 13h5M8 17h3"></path></svg></a>
      </div>
      ${productSearchMarkup}
      ${productSearchScript}
    </nav>
  </header>
  <main class="${isHome ? "home-main" : `page-main${isAbout ? " about-page" : ""}`}">
    ${hero}
    ${content}
  </main>
  ${homeScript}
  <script>
  (() => {
    const toggle = document.querySelector(".menu-toggle");
    const menu = document.querySelector("#site-menu");
    if (!toggle || !menu) return;
    const resetSubmenus = () => {
      menu.querySelectorAll(".menu-item.is-submenu-open").forEach(item => item.classList.remove("is-submenu-open"));
      menu.querySelectorAll(".menu-item > a[aria-expanded]").forEach(link => link.setAttribute("aria-expanded", "false"));
    };
    const setMenuState = isOpen => {
      toggle.setAttribute("aria-expanded", String(isOpen));
      toggle.setAttribute("aria-label", isOpen ? "關閉主選單" : "開啟主選單");
      menu.classList.toggle("is-open", isOpen);
      if (!isOpen) resetSubmenus();
    };
    toggle.addEventListener("click", () => setMenuState(!menu.classList.contains("is-open")));
    const openSubmenu = (menuItem) => {
      menu.querySelectorAll(".menu-item.is-submenu-open").forEach(item => {
        item.classList.remove("is-submenu-open");
        const parentLink = item.querySelector(".menu-item > a[aria-expanded]");
        if (parentLink) parentLink.setAttribute("aria-expanded", "false");
      });
      menuItem.classList.add("is-submenu-open");
      const parentLink = menuItem.querySelector(":scope > a[aria-expanded]");
      if (parentLink) parentLink.setAttribute("aria-expanded", "true");
    };
    menu.addEventListener("click", (event) => {
      const link = event.target.closest("a");
      const menuItem = link && link.closest(".menu-item");
      const hasSubmenu = menuItem && menuItem.querySelector(".submenu");
      if (link && hasSubmenu && !menuItem.classList.contains("is-submenu-open")) {
        event.preventDefault();
        openSubmenu(menuItem);
        return;
      }
      if (link) {
        setMenuState(false);
      }
    });
    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && menu.classList.contains("is-open")) {
        setMenuState(false);
        toggle.focus();
      }
    });
  })();
  </script>
  <script>
  (() => {
    const announcement = document.querySelector("[data-site-announcement]");
    const message = announcement?.querySelector("[data-site-announcement-message]");
    if (!announcement || !message) return;
    const messages = ["所有產品運費另計", "彌月專區訂購滿30盒以上享有特價優惠"];
    let index = 0;
    let rotationTimer = 0;
    let transitionTimer = 0;
    const rotate = () => {
      message.classList.add("is-changing");
      window.clearTimeout(transitionTimer);
      transitionTimer = window.setTimeout(() => {
        index = (index + 1) % messages.length;
        message.textContent = messages[index];
        message.classList.remove("is-changing");
      }, 220);
      rotationTimer = window.setTimeout(rotate, 4000);
    };
    const restart = () => {
      window.clearTimeout(rotationTimer);
      window.clearTimeout(transitionTimer);
      message.classList.remove("is-changing");
      rotationTimer = window.setTimeout(rotate, document.hidden ? 4000 : 400);
    };
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden) restart();
    });
    restart();
  })();
  </script>
  <footer class="footer"><span class="footer-item">© 2018 - 2026 森森點心坊. All Rights Reserved.</span><span class="footer-separator" aria-hidden="true"> | </span><span class="footer-item">Design by <a href="https://www.aq-webdesign.com/index.html" target="_blank" rel="noreferrer">A.Q.webdesign</a>.</span><span class="footer-separator" aria-hidden="true"> | </span><span class="footer-item"><a href="/%e9%9a%b1%e7%A7%81%e6%ac%8a%e6%A2%9d%e6%ac%be/">隱私權政策</a></span></footer>
  <div class="sensen-cart-overlay" id="sensen-cart-overlay" hidden></div>
  <aside class="sensen-cart-drawer" id="sensen-cart-drawer" aria-label="購物車" aria-hidden="true"><div class="sensen-cart-head"><h2>購物車</h2><button class="sensen-cart-close" type="button" aria-label="關閉購物車">×</button></div><div class="sensen-cart-body"><p data-cart-message>載入中…</p><div data-cart-items></div><div class="sensen-cart-fields" data-cart-options hidden><label>優惠碼<div class="sensen-cart-coupon-row"><input data-cart-coupon type="text" placeholder="輸入優惠碼" autocomplete="off"><button class="sensen-cart-coupon-apply" type="button" data-cart-apply-coupon>套用</button></div></label><label>Pickup date（取貨日期）<input data-cart-pickup type="date"></label><small data-cart-date-hint></small><p class="sensen-cart-quote-message" data-cart-quote-message role="status"></p></div></div><div class="sensen-cart-foot"><div class="sensen-cart-price-lines" data-cart-price-lines hidden><div><span>小計</span><strong data-cart-subtotal>$0.00</strong></div><div data-cart-discount-row hidden><span>折扣</span><strong data-cart-discount>-$0.00</strong></div><div class="is-total"><span>合計</span><strong data-cart-total>$0.00</strong></div></div><a class="button" href="/checkout/">結帳</a><a class="sensen-cart-secondary" href="/customer/admin/">前往會員中心</a></div></aside>
${purchaseScripts ? `\n  ${purchaseScripts}` : "\n  "}
  <script src="${PICKUP_DATE_CALENDAR_SCRIPT_URL}"></script>
  <script src="${CART_DRAWER_SCRIPT_URL}"></script>
</body>
</html>`;
}

function readStaticPublishedNews() {
  // News content belongs to D1 and is fetched by the browser API modules.
  return [];
}

function staticNewsImagePath(value) {
  const image = String(value || "").trim();
  if (!image) return "";
  if (/^\/(?:assets\/)?images\//i.test(image)) return image.replace(/^\/assets\/images\//i, "/images/");
  if (/^https?:\/\//i.test(image)) return image;
  return `/images/${image.replace(/^\.\//, "").replace(/^assets\/images\//, "")}`;
}

function staticNewsHref(article) {
  if (article.id === "birthday-cake-2026") return "/產品介紹/生日蛋糕-下方有dm供下載-264/";
  return `/latest-news/article/${encodeURIComponent(article.slug || article.id)}/`;
}

function staticNewsCards(articles, className = "latest-news") {
  return articles.map((article) => {
    const image = staticNewsImagePath(article.image);
    const imageMarkup = image
      ? `<img src="${escapeAttr(image)}" alt="${escapeAttr(article.title)}" loading="lazy">`
      : `<div class="${className}-card-placeholder" aria-hidden="true">森森點心坊</div>`;
    const excerpt = article.excerpt || article.content || "";
    if (className === "home-news") {
      return `<a class="home-news-card" href="${escapeAttr(staticNewsHref(article))}"><div class="home-news-card-image">${imageMarkup}</div><small>${escapeHtml(article.publishAt ? new Date(article.publishAt).toLocaleDateString("zh-TW") : "")}</small><h3>${escapeHtml(article.title)}</h3><span>更多</span></a>`;
    }
    return `<article class="latest-news-card" data-news-category="${escapeAttr(article.category)}"><a class="latest-news-card-link" href="${escapeAttr(staticNewsHref(article))}" aria-label="查看${escapeAttr(article.title)}完整內容"><div class="latest-news-card-media"><div class="latest-news-card-image">${imageMarkup}</div></div><div class="latest-news-card-copy"><p class="latest-news-card-date"><span aria-hidden="true">◷</span>${escapeHtml(article.publishAt ? new Date(article.publishAt).toLocaleDateString("zh-TW") : "")}</p><h2>${escapeHtml(article.title)}</h2><p class="latest-news-card-excerpt">${escapeHtml(excerpt)}</p><span class="latest-news-card-readmore">查看完整內容 <span aria-hidden="true">→</span></span></div></a></article>`;
  }).join("");
}

function homeContent() {
  const giftTiles = [
    ["/images/macadamia-nut-tart.jpg", "夏威夷豆塔"],
    ["/images/pork-floss-pastry.jpg", "肉鬆餅"],
    ["/images/palmiers-fb3.jpg", "蝴蝶酥"],
    ["/images/almond-layer-pastry-1.jpg", "杏仁千層酥"],
    ["/images/sun-cake-thumbnail-copy.jpg", "經典奶油餅"],
    ["/images/egg-roll-1.jpg", "手工蛋捲"],
    ["/images/assorted-cookies.jpg", "綜合餅乾"],
    ["/images/sandwich-7-2.jpg", "三明治點心"],
  ].map(([source, label]) => `<a class="gift-tile" href="/%e7%94%a2%e5%93%81%e4%bb%8b%e7%b4%b9/%e4%bc%b4%e6%89%8b%e7%a6%ae/" aria-label="${escapeAttr(label)}"><img src="${escapeAttr(source)}" alt="${escapeAttr(label)}"></a>`).join("");
  const slides = HOME_SLIDES.map(([source, label], index) => `<div class="carousel-slide${index === 0 ? " is-active" : ""}" data-carousel-slide>
      ${imageSlotHtml({ source, label })}
    </div>`).join("");
  const dots = HOME_SLIDES.map(([, label], index) => `<button type="button" class="slider-dot${index === 0 ? " is-active" : ""}" data-carousel-dot aria-label="顯示第 ${index + 1} 張輪播圖片" aria-selected="${index === 0 ? "true" : "false"}"></button>`).join("");
  return `<section class="home-copy">
    <div class="hero-split">
      <div class="home-carousel" data-home-carousel aria-label="首頁輪播">
        <div class="carousel-viewport"><div class="carousel-track">${slides}</div></div>
        <div class="carousel-controls-row">
          <button type="button" class="carousel-control previous" data-carousel-previous aria-label="上一張">‹</button>
          <div class="slider-dots" role="tablist" aria-label="首頁輪播控制項">${dots}</div>
          <button type="button" class="carousel-control next" data-carousel-next aria-label="下一張">›</button>
        </div>
      </div>
    </div>
  </section>
  <section class="home-intro"><div class="home-intro-copy"><div class="home-intro-copy-title"><h2>享受</h2><h3>嘴角上揚的幸福</h3></div><div class="home-intro-copy-lower"><span class="wheat-mark">✦</span><div class="home-intro-copy-english"><p>Fresh, healthy and delicious.</p><p>Sensen always thinks about you.</p></div></div></div>
    <div class="quick-links">
      <a aria-label="生日蛋糕" href="/最新消息/?category=sensen-coffee">${imageSlotHtml({ source: "https://www.sensen.com.tw/wp-content/uploads/2024/11/%E9%A6%96%E9%A0%81%E5%9C%96%E7%89%87-1.jpg", label: "Birthday Cake" })}<span>Birthday Cake</span><strong>生日蛋糕</strong><span class="card-arrow" aria-hidden="true">→</span></a>
      <a aria-label="彌月禮盒" href="/%e9%a0%82%e5%ae%b6%e5%bd%8c%e6%9c%88/%e6%b3%a2%e5%a3%ab%e9%a0%93%e6%b4%be%e7%b3%bb%e5%88%97/">${imageSlotHtml({ source: "https://www.sensen.com.tw/wp-content/uploads/2024/11/%E6%A3%ae%E6%A3%ae%E9%A6%96%e9%A0%81-2.jpg", label: "Baby Gift Box" })}<span>Baby Gift Box</span><strong>彌月禮盒</strong><span class="card-arrow" aria-hidden="true">→</span></a>
    </div>
  </section>
  <section class="home-taste"><div class="image-slot"><span>彌月試吃圖片預留位</span></div><div><h2>彌月試吃申請</h2><p class="eyebrow">TOP HOUSE &amp; SENSEN BAKERY</p><p>無論您是懷孕中的媽咪或是寶寶剛誕生，都感謝您給予機會選<br class="home-taste-mobile-break">擇森森彌月蛋糕，讓我們與您一同分享這份幸福的喜悅！(產<br class="home-taste-mobile-break">前產後均可申請。產前建議懷孕35週以上的媽咪唷!)</p><a class="button" href="/%e9%a0%82%e5%ae%b6%e5%bd%8c%e6%9c%88/taste_apply/">線上申請</a></div></section>
  <section class="home-section" data-home-news-section hidden><div class="section-heading"><div><p class="eyebrow">latest news</p><h2>最新消息</h2></div><a href="/最新消息/">更多訊息</a></div><div class="home-news-grid" data-home-news-list></div></section><script src="${HOME_NEWS_SCRIPT_URL}"></script>
  <section class="gift-section"><div class="gift-copy"><img class="gift-icon" src="/images/home-icon-giftbox.png" alt="" aria-hidden="true"><h2>精選伴手禮</h2><p>各式經典組合<br>多樣化的選擇<br>吃進嘴裡都是幸福的味道</p><a class="button" href="/%e7%94%a2%e5%93%81%e4%bb%8b%e7%b4%b9/%e4%bc%b4%e6%89%8b%e7%a6%ae/">更多伴手禮</a></div><div class="gift-mosaic">${giftTiles}</div></section>
  <section class="home-catering"><div class="catering-copy"><div class="catering-panel"><div class="catering-title-row"><img class="catering-icon" src="/images/home-icon-cutlery.png" alt="" aria-hidden="true"><div><h2>酒會/外燴服務</h2><p>嚴選食材。精心烹調。味覺饗宴</p></div></div><span class="catering-wave" aria-hidden="true"></span><a class="button" href="/%e7%b2%be%e7%b7%bb%e5%a4%96%e7%87%b4-355/">了解更多 <span aria-hidden="true">›</span></a></div></div><div class="catering-images"><a class="catering-card buffet" href="/%e7%b2%be%e7%b7%bb%e5%a4%96%e7%87%b4-355/">${imageSlotHtml({ source: "/images/home-buffet.jpg", label: "Buffet" })}<div class="catering-card-copy"><span>Buffet</span><strong>精緻外燴</strong><small>菜單下載</small><em aria-hidden="true">⌄</em></div></a><a class="catering-card tea-party" href="/%e8%8c%b6%e6%9c%83%e9%bb%9e%e5%bf%83-tea-party/">${imageSlotHtml({ source: "/images/home-catering.jpg", label: "Tea Party" })}<div class="catering-card-copy"><span>Tea Party</span><strong>茶會點心</strong><small>菜單下載</small><em aria-hidden="true">⌄</em></div></a></div></section>
  `.replace(/<section class="home-catering">[\s\S]*?<\/section>/, "");
}

function aboutContent() {
  return `<section class="about-content">
    <img class="about-wheat" src="/images/icon-wheat.png" alt="" aria-hidden="true">
    <div class="about-inner">
      <div class="about-photo-grid">
        <figure class="about-photo about-photo-flavor">
          <img src="/images/about-1.jpg" alt="剛出爐的麵包">
        </figure>
        <figure class="about-photo about-photo-ingredients">
          <img src="/images/about-2.jpg" alt="雞蛋、麵粉與烘焙食材">
        </figure>
      </div>
      <div class="about-copy">
        <h2>品質保證，森森始終為您設想</h2>
        <h3>嘴角上揚的幸福</h3>
        <p>自2001年成立第一家森森歐式點心坊門市，經歷消費者的種種考驗與指導建議<br>下，獲得每一位消費者的青睞，並在2003年成立第二家森森歐式點心坊分店來<br>為大家服務，以滿足不斷口碑相傳的顧客。陸續再成立第三、第四家分店在鳳<br>山區域為大家服務。</p>
      </div>
    </div>
    <section class="about-flavor">
      <div class="about-flavor-inner">
        <img class="about-flavor-icons" src="/images/about-3.png" alt="新鮮、健康、美味">
        <div class="about-flavor-copy">
          <h2>每一口都是幸福的滋味</h2>
          <p>為了維持優良品質，我們在每個小細節都相當注意。而每項商品也都是限量推<br>出，為了就是讓您感受每一口都是幸福的滋味。</p>
        </div>
      </div>
    </section>
    <section class="about-more">
      <img class="about-more-mark" src="/images/about-4.png" alt="" aria-hidden="true">
      <h2>豐富多樣的選擇，嘴角上揚的幸福。</h2>
      <div class="about-actions">
        <a href="/%E9%96%80%E5%B8%82%E8%B3%87%E8%A8%8A/">門市據點</a>
        <a href="https://www.facebook.com/sensenbakery/" target="_blank" rel="noreferrer">Facebook</a>
      </div>
    </section>
  </section>`;
}

function productIntroContent() {
  const birthdayProducts = [
    ...CAKE_SECTIONS[0].products,
    ...(CAKE_SECTIONS[0].loadMoreProducts || []),
  ].map(([title, likes, image, href]) => ({ title: title.replace(/<br>/g, ""), likes, image, href, price: PRODUCT_PRICE_LABEL }));
  const sections = [
    {
      eyebrow: "BIRTHDAY CAKE",
      title: "生日蛋糕",
      icon: "/images/icon-cake.png",
      href: "/%e7%94%a2%e5%93%81%e4%bb%8b%e7%b4%b9/%e7%94%9f%e6%97%a5%e8%9b%8b%e7%b3%95-%e4%b8%8b%e6%96%b9%e6%9c%89dm%e4%be%9b%e4%b8%8b%e8%bc%89-264/",
      products: birthdayProducts,
    },
    {
      eyebrow: "SOUVENIR",
      title: "伴手禮",
      icon: "/images/icon-cupcake.png",
      href: "/%e7%94%a2%e5%93%81%e4%bb%8b%e7%b4%b9/%e4%bc%b4%e6%89%8b%e7%a6%ae/",
      products: SOUVENIR_PRODUCTS.map(([title, href, image, likes]) => ({ title, href, image, likes, price: PRODUCT_PRICE_LABEL })),
    },
  ];
  const sectionHtml = sections.map((section) => {
    const cards = section.products.map((product) => {
      if (section.kind === "menu") {
        return "<article class=\"product-intro-menu-card\"><a href=\"" + escapeAttr(section.href) + "\"><img src=\"/images/" + escapeAttr(product.image) + "\" alt=\"" + escapeAttr(product.title) + "\"><strong>" + escapeHtml(product.title) + "</strong></a></article>";
      }
      return "<article class=\"product-intro-card\"><a class=\"product-intro-card-link\" href=\"" + escapeAttr(product.href) + "\"><img src=\"/images/" + escapeAttr(product.image) + "\" alt=\"" + escapeAttr(product.title) + "\"><div class=\"product-intro-card-meta\"><div class=\"product-intro-card-title\"><strong>" + escapeHtml(product.title) + "</strong><span class=\"product-intro-card-price\">" + escapeHtml(product.price) + "</span></div><span class=\"product-intro-card-likes\"><b aria-hidden=\"true\">♡</b> " + escapeHtml(product.likes) + "</span></div></a></article>";
    }).join("");
    return "<section class=\"product-intro-section\" data-product-intro-section>" +
      "<div class=\"product-intro-section-heading\"><div><p>" + escapeHtml(section.eyebrow) + "</p><h2><img src=\"" + escapeAttr(section.icon) + "\" alt=\"\" aria-hidden=\"true\">" + escapeHtml(section.title) + "</h2></div><div class=\"product-intro-carousel-controls\"><button type=\"button\" data-product-intro-previous aria-label=\"向左滑動\">‹</button><button type=\"button\" data-product-intro-next aria-label=\"向右滑動\">›</button></div></div>" +
      "<div class=\"product-intro-carousel\"><div class=\"product-intro-track\" data-product-intro-track tabindex=\"0\">" + cards + "</div></div>" +
      "<a class=\"product-intro-load-more\" href=\"" + escapeAttr(section.href) + "\">▪▪ Load more</a>" +
      "</section>";
  }).join("");
  return "<section class=\"product-intro-page\">" + sectionHtml + "</section>" +
    "<script>(function(){document.querySelectorAll(\"[data-product-intro-section]\").forEach(function(section){var track=section.querySelector(\"[data-product-intro-track]\");if(!track)return;var move=function(direction){track.scrollBy({left:direction*Math.max(track.clientWidth*.82,260),behavior:\"smooth\"});};section.querySelector(\"[data-product-intro-previous]\").addEventListener(\"click\",function(){move(-1);});section.querySelector(\"[data-product-intro-next]\").addEventListener(\"click\",function(){move(1);});});})();</script>";
}

function seasonalCatalogContent(localPath) {
  const catalog = SEASONAL_CATALOGS.get(localPath);
  if (!catalog) return "";
  return `<section class="seasonal-catalog-page">
    <section class="seasonal-catalog-intro">
      <p class="seasonal-catalog-eyebrow">${escapeHtml(catalog.eyebrow)}</p>
      <h2>${escapeHtml(catalog.title)}精選</h2>
      <p class="seasonal-catalog-description">${escapeHtml(catalog.intro)}</p>
    </section>
    <section class="seasonal-catalog-empty" aria-label="${escapeAttr(catalog.title)}商品列表">
      <p>商品內容即將上架，敬請期待。</p>
    </section>
  </section>`;
}

function birthdayCakeLoadMoreScript() {
  return `<script id="cake-load-more-script">
  (() => {
    const toggleCakeProducts = (button) => {
      const category = button.closest(".cake-category");
      const items = category ? category.querySelector("[data-cake-load-more-items]") : null;
      if (!items) return;
      const expanded = button.getAttribute("aria-expanded") === "true";
      items.hidden = expanded;
      button.setAttribute("aria-expanded", String(!expanded));
      button.textContent = expanded ? "▪▪ Load more" : "▪▪ 收起商品";
    };
    document.addEventListener("click", (event) => {
      const button = event.target.closest ? event.target.closest("[data-cake-load-more]") : null;
      if (button) toggleCakeProducts(button);
    });
  })();
  </script>`;
}

function birthdayCakeContent() {
  return storefrontCatalogContent("cakes");
}

function legacyBirthdayCakeContent() {
  const sectionHtml = CAKE_SECTIONS.map((section, index) => {
    const iconHtml = section.icon
      ? `<img class="cake-section-icon" src="${escapeAttr(section.icon)}" alt="" aria-hidden="true">`
      : "";
    const cardHtml = ([name, , image, href]) => `<article class="cake-product-card">
        <a class="cake-product-card-link" href="${escapeAttr(href)}">
          <span class="cake-product-image">
            <img src="/images/${escapeAttr(image)}" alt="${escapeAttr(name.replace(/<br>/g, ""))}">
          </span>
        </a>
        <div class="cake-product-meta">
          <a class="cake-product-title-link" href="${escapeAttr(href)}"><span class="cake-product-title">${name}</span></a>
        </div>
      </article>`;
    const extraBirthdayCakeProducts = index === 0 ? NEW_BIRTHDAY_CAKE_PRODUCT_ROWS : [];
    const cards = section.products.map(cardHtml).join("");
    const loadMoreCards = [...(section.loadMoreProducts || []), ...extraBirthdayCakeProducts].map(cardHtml).join("");
    const loadMore = section.loadMore || extraBirthdayCakeProducts.length
      ? `<div class="cake-load-more"><button class="cake-load-more-button" type="button" data-cake-load-more aria-expanded="false">▪▪ Load more</button></div>`
      : "";
    const headingText = index === 0
      ? ""
      : `<p>${escapeHtml(section.eyebrow)}</p>
        <h2>${escapeHtml(section.title)}</h2>`;
    return `<section class="cake-category ${index === 0 ? "is-first" : ""}">
      <div class="cake-category-heading">
        ${iconHtml}
        ${headingText}
      </div>
      <div class="cake-product-grid">${cards}</div>${loadMoreCards ? `
      <div class="cake-product-grid cake-product-grid-more" data-cake-load-more-items hidden>${loadMoreCards}</div>` : ""}
      ${loadMore}
    </section>`;
  }).join("");

  return `<section class="cake-page">
    ${sectionHtml}
    <section class="cake-dm" id="cake-dm">
      <a href="https://drive.google.com/file/d/1QW07oLnBIAq4wa2NuMnL7oZZvS-uu0je/view" class="cake-dm-link" target="_blank" rel="noreferrer">生日蛋糕DM下載 <span aria-hidden="true">→</span></a>
      <a class="cake-dm-icon" href="https://drive.google.com/file/d/1QW07oLnBIAq4wa2NuMnL7oZZvS-uu0je/view" target="_blank" rel="noreferrer" aria-label="開啟生日蛋糕 DM"><span class="cake-dm-book" aria-hidden="true"></span></a>
      <p>森森不定期推出各式新品蛋糕，歡迎關注我們的FB。</p>
    </section>
  </section>
  ${birthdayCakeLoadMoreScript()}`;
}

function inquirySection({ id, title, subject }) {
  return `<section class="catering-inquiry" id="${escapeAttr(id)}" aria-labelledby="${escapeAttr(id)}-title">
    <div class="catering-inquiry-heading">
      <p>Inquiry</p>
      <h2 id="${escapeAttr(id)}-title">${escapeHtml(title)}</h2>
      <span>請留下活動需求，森森團隊將盡快與您聯繫。</span>
    </div>
    <form class="catering-inquiry-form" data-catering-inquiry data-inquiry-subject="${escapeAttr(subject)}" novalidate>
      <label class="catering-inquiry-field">
        <span>姓名 <b>*</b></span>
        <input name="name" type="text" placeholder="請輸入姓名" autocomplete="name" required>
      </label>
      <label class="catering-inquiry-field">
        <span>電話 <b>*</b></span>
        <input name="phone" type="tel" placeholder="請輸入聯絡電話" autocomplete="tel" required>
      </label>
      <label class="catering-inquiry-field">
        <span>Email <b>*</b></span>
        <input name="email" type="email" placeholder="you@email.com" autocomplete="email" required>
      </label>
      <label class="catering-inquiry-field catering-inquiry-field-wide">
        <span>地址 <b>*</b></span>
        <input name="address" type="text" placeholder="請輸入活動地址" autocomplete="street-address" required>
      </label>
      <label class="catering-inquiry-field">
        <span>預計人數 <b>*</b></span>
        <select name="guests" required>
          <option value="">請選擇人數</option>
          <option>2–10 人</option>
          <option>11–30 人</option>
          <option>31–50 人</option>
          <option>51–100 人</option>
          <option>101 人以上</option>
        </select>
      </label>
      <label class="catering-inquiry-field">
        <span>日期 <b>*</b></span>
        <input name="date" type="date" required>
      </label>
      <label class="catering-inquiry-field">
        <span>時間 <b>*</b></span>
        <select name="time" required>
          <option value="">請選擇時間</option>
          <option>上午 09:00</option>
          <option>上午 10:00</option>
          <option>上午 11:00</option>
          <option>下午 01:00</option>
          <option>下午 02:00</option>
          <option>下午 03:00</option>
          <option>下午 04:00</option>
          <option>下午 05:00</option>
        </select>
      </label>
      <label class="catering-inquiry-field catering-inquiry-field-wide">
        <span>特殊需求</span>
        <textarea name="specialRequests" placeholder="過敏、飲食需求、活動場合或其他需求……"></textarea>
      </label>
      <div class="catering-inquiry-actions">
        <p class="catering-inquiry-message" data-inquiry-message role="status" aria-live="polite"></p>
        <button class="catering-inquiry-submit" type="submit">送出詢價</button>
      </div>
    </form>
  </section>`;
}

function inquiryScript() {
  return `<script>
  (() => {
    document.querySelectorAll("[data-catering-inquiry]").forEach((form) => {
      const message = form.querySelector("[data-inquiry-message]");
      const button = form.querySelector("button[type=submit]");
      form.addEventListener("submit", async (event) => {
        event.preventDefault();
        if (!form.reportValidity()) return;
        const originalLabel = button.textContent;
        button.disabled = true;
        button.textContent = "送出中…";
        message.textContent = "";
        const value = (name) => form.elements[name]?.value.trim() || "";
        const payload = {
          name: value("name"),
          phone: value("phone"),
          email: value("email"),
          subject: form.dataset.inquirySubject || "外燴詢價",
          message: [
            "預計人數：" + value("guests"),
            "活動日期：" + value("date"),
            "活動時間：" + value("time"),
            "活動地址：" + value("address"),
            "特殊需求：" + (value("specialRequests") || "無")
          ].join("\\n")
        };
        try {
          const response = await fetch("/api/contact", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
          });
          const data = await response.json().catch(() => ({}));
          if (!response.ok) throw new Error(data.error || "送出失敗，請稍後再試。");
          form.reset();
          message.className = "catering-inquiry-message is-success";
          message.textContent = "詢價資料已送出，謝謝您！森森團隊將盡快與您聯繫。";
        } catch (error) {
          message.className = "catering-inquiry-message is-error";
          message.textContent = error.message;
        } finally {
          button.disabled = false;
          button.textContent = originalLabel;
        }
      });
    });
  })();
  </script>`;
}

const BOSTON_GIFTS = [
  ["boston-pa1.jpg", "PA1", "9吋波士頓派×1、油飯8兩×1、紅蛋×2", 380, "top-house-pa1-boston-gift"],
  ["boston-pa2.jpg", "PA2", "9吋波士頓派×1、小檸檬×1、KT蛋糕×1、手工餅乾×1", 430, "top-house-pa2-boston-gift"],
  ["boston-pa3.png", "PA3", "9吋波士頓派×1、草莓大福×3", 425, "top-house-pa3-boston-gift"],
  ["boston-pa4.png", "PA4", "9吋波士頓派×1、草莓大理石×1", 458, "top-house-pa4-boston-gift"],
];


const BIG_BEAR_GIFTS = [
  ["c1.png", "C1", "草莓大理石x1、經典巧克力x1、油飯8兩x1、紅蛋x2", 516, "top-house-c1-big-bear"],
  ["c2.png", "C2", "草莓大理石x1、鈕釦牛軋餅x1、珍珠脆糖小泡芙x1、達克瓦茲x3", 508, "top-house-c2-big-bear"],
  ["c7.png", "C3", "9吋烤布蕾x1、油飯8兩x1、紅蛋x2", 500, "top-house-c3-big-bear"],
  ["b1-copy.png", "B1", "草莓大理石x1、經典巧克力x1", 396, "top-house-b1-little-bear"],
  ["b2.png", "B2", "草莓大理石x1、小檸檬x1、KT貓蛋糕x1、手工餅干x2", 368, "top-house-b2-little-bear"],
  ["b3.png", "B3", "草莓大理石x1、油飯8兩x1、紅蛋x2", 313, "top-house-b3-little-bear"],
  ["b4.png", "B4", "草莓大理石x1、小檸檬x1、KT貓蛋糕x1、手工餅干x1、紅蛋x2", 353, "top-house-b4-little-bear"],
  ["c8.png", "C4", "6吋輕乳酪蛋糕x1、油飯8兩x1、紅蛋x2", 475, "top-house-c4-big-bear"],
];
const BIG_BEAR_STYLES = [["cheese.jpg", "波士頓派禮盒"], ["single-piece.jpg", "單條禮盒"], ["little-bear.jpg", "小熊禮盒"], ["big-bear.jpg", "大熊禮盒"]];

// These products stay under the original 頂家彌月 pages. They are deliberately
// excluded from the storefront category renderer, while still getting the same
// card/detail route behavior as online-store products.
const TOP_HOUSE_PRODUCT_RECORDS = [
  ["波士頓派", "poston-cream-pie-1.png", 260, "top-house-boston-classic"],
  ...BOSTON_GIFTS.map(([image, title, description, price, id]) => [title, image, price, id]),
  ...BIG_BEAR_GIFTS.map(([image, title, description, price, id]) => [title, image, price, id]),
  ...COUNTRY_CHEESE_GIFTS.map(([image, title, description, price, id]) => [title, image, price, id]),
  ...ROUND_PIE_PRODUCTS,
  ["A10 紫羅蘭", "a2-2.jpg", 288, "top-house-a10-violet"],
  ...LONG_CAKE_HOT_PRODUCTS,
  ...LONG_CAKE_MARBLE_PRODUCTS,
  ...LONG_CAKE_NAPOLEON_PRODUCTS,
  ...PAIRING_PRODUCTS.map(([title, image, note, price, id]) => [title, image, price, id]),
];
const TOP_HOUSE_PRODUCT_BY_ID = new Map(TOP_HOUSE_PRODUCT_RECORDS.map(record => [record[3], record]));

function bigBearContent() {
  const cards = BIG_BEAR_GIFTS.map(([image, label, description, price, id]) => topHouseProductCardMarkup([label, image, price, id], label === "C4" ? "big-bear-card-c4" : "", description));
  const bigBearCards = [cards[0], cards[1], cards[2], cards[7]];
  const littleBearCards = cards.slice(3, 7);
  const styleCards = BIG_BEAR_STYLES.map(([image, label]) => "<figure class=\"big-bear-style-card\"><img src=\"/images/" + escapeAttr(image) + "\" alt=\"" + escapeAttr(label) + "\" loading=\"lazy\"></figure>").join("");
  return "<section class=\"big-bear-page\"><section class=\"big-bear-hero\"><div class=\"big-bear-hero-title\"><h1>大熊/小熊禮盒</h1></div></section><div class=\"big-bear-baby\"><img src=\"/images/icon-baby.png\" alt=\"\" aria-hidden=\"true\"></div><section class=\"big-bear-section\"><h2>大熊禮盒</h2><div class=\"big-bear-grid big-bear-grid-four\">" + bigBearCards.join("") + "</div></section><section class=\"big-bear-section big-bear-little-section\"><h2>小熊禮盒</h2><div class=\"big-bear-grid big-bear-grid-four\">" + littleBearCards.join("") + "</div></section><section class=\"big-bear-styles\"><h2>••• 禮盒款式 •••</h2><div class=\"big-bear-style-grid\">" + styleCards + "</div></section><section class=\"boston-dm\" id=\"big-bear-dm\"><a href=\"https://drive.google.com/file/d/1gB4kJcxl41n37cECHSsaaqRxJhWQ1Znn/view?usp=drive_link\" target=\"_blank\" rel=\"noreferrer\" class=\"boston-dm-title\"><strong>彌月禮盒DM下載</strong><span>⟶</span></a><a href=\"https://drive.google.com/file/d/1gB4kJcxl41n37cECHSsaaqRxJhWQ1Znn/view?usp=drive_link\" target=\"_blank\" rel=\"noreferrer\" class=\"boston-dm-icon\" aria-label=\"查看彌月禮盒 DM\"><span class=\"boston-dm-book\" aria-hidden=\"true\"></span></a><p>完整商品資訊及價格，請參閱彌月商品目錄!</p></section></section>";
}


function bostonPieContent() {
  const giftCards = BOSTON_GIFTS.map(([image, label, description, price, id]) => topHouseProductCardMarkup([label, image, price, id], "boston-gift-card", description)).join("");
  return `<section class="boston-page">
    <section class="boston-product-feature">
      <div class="boston-product-visual"><img src="/images/poston-cream-pie-1.png" alt="波士頓鮮奶派與禮盒"></div>
      <div class="boston-product-copy">
        <p class="boston-product-kicker">6倍乳</p>
        <h2>波士頓鮮奶派</h2>
        <p class="boston-product-english">Boston Cream Pie</p>
        <p class="boston-product-description">將鮮奶中去除83%的水，留下的精華爽口不甜<br>膩且富有細緻的口感。</p>
        <hr>
        <p class="boston-product-spec">波士頓派尺寸：9吋(23cm±10%)<br>印刷包裝：手繪水彩風格&amp;禮盒霧模搭配高質感<br>Pantone金屬色側邊。手提式紙盒設計，恕不<br>另外提供袋子</p>
        <img class="boston-vegetarian-badge" src="/images/icon-vlml.png" alt="奶蛋素">
      </div>
    </section>
    <section class="boston-gift-section" id="boston-gifts">
      <h2>波士頓彌月禮盒系列</h2>
      <div class="boston-gift-grid">${giftCards}</div>
    </section>
    <section class="boston-dm" id="boston-dm">
      <a href="https://drive.google.com/file/d/1gB4kJcxl41n37cECHSsaaqRxJhWQ1Znn/view?usp=drive_link" target="_blank" rel="noreferrer" class="boston-dm-title"><strong>彌月禮盒DM下載</strong><span>⟶</span></a>
      <a href="https://drive.google.com/file/d/1gB4kJcxl41n37cECHSsaaqRxJhWQ1Znn/view?usp=drive_link" target="_blank" rel="noreferrer" class="boston-dm-icon" aria-label="查看彌月禮盒 DM"><span class="boston-dm-book" aria-hidden="true"></span></a>
      <p>完整商品資訊及價格，請參閱彌月商品目錄!</p>
    </section>
  </section>`;
}

const PRODUCT_PRICE_LABEL = "價格洽詢";

const SOUVENIR_PRODUCTS = [
  ["豆塔禮盒", "/product-item/豆塔禮盒", "photo-2.jpg", 9],
  ["肉鬆餅禮盒", "/product-item/森森肉鬆餅", "pork-floss-pastry-4.jpg", 17],
  ["蝴蝶酥禮盒", "/product-item/souvenir-palmier-10", "palmiers-2.jpg", 8],
  ["杏仁千層酥", "/product-item/鈕扣牛軋餅", "almond-layer-pastry.jpg", 10],
  ["經典奶油餅禮盒", "/product-item/太陽餅禮盒", "sun-cake-thumbnail-copy.jpg", 6],
  ["手工蛋捲", "/product-item/手工蛋捲", "egg-roll-2.jpg", 4],
  ["鈕釦牛軋餅", "/product-item/鈕扣餅乾", "button-nougat-pastry-inside-page-3-1.jpg", 7],
  ["達克瓦茲禮盒", "/product-item/鳳梨酥禮盒", "dacquoise.jpg", 4],
  ["土鳳梨酥禮盒（12入）", "/product-item/土鳳梨酥禮盒", "S__294150148_0.webp", 7],
  ["日式大福禮盒", "/product-item/日式大福禮盒", "daifuku-3.jpg", 10],
  ["玫瑰鹽蛋黃酥禮盒（9入）", "/product-item/玫瑰鹽蛋黃酥禮盒", "S__294150156_0.webp", 0],
  ["玫瑰鹽綜合蛋黃酥禮盒（9入）", "/product-item/玫瑰鹽綜合蛋黃酥禮盒", "S__294150156_0.webp", 0],
];

const STOREFRONT_PRODUCT_ID_PATHS = {
  "emerald-lysk": "/product-item/綠寶石萊思克季節限定-1870",
  "strawberry-lysk": "/product-item/草莓萊思克季節限定-1868",
  "caramel-party": "/product-item/焦糖派對-732",
  "gulava": "/product-item/古拉瓦",
  "passion-pear": "/product-item/百香洋梨-728",
  "colorful-world": "/product-item/繽紛世界",
  "mocha": "/product-item/摩卡",
  "hazelnut-crunch": "/product-item/榛果脆心巧思",
  "black-forest": "/product-item/黑森林",
  "souffle": "/product-item/雪芙蕾",
  "macaron-forest": "/product-item/馬卡龍森林",
  "strawberry-shudo": "/product-item/草莓修多季節限定",
  "rose-bouquet": "/product-item/玫瑰花束-210",
  "bodhi-cake": "/product-item/波笛-209",
  "puff-kingdom": "/product-item/泡芙王國",
  "uji-hayakaze": "/product-item/宇治禾風-205",
  "blueberry-lysk": "/product-item/藍莓萊思克-204",
  "angel-cake": "/product-item/天使",
  "spiderman": "/product-item/蜘蛛人-1157",
  "polar-bear": "/product-item/北極熊",
  "hibachi-shiba": "/product-item/喜八柴柴-259",
  "rilakkuma": "/product-item/拉拉熊",
  "pikachu": "/product-item/皮卡丘",
  "cute-rabbit": "/product-item/可愛兔",
  "oreo-ice-cream": "/product-item/oreo冰淇淋蛋糕-1878",
  "yellow-duck-ice-cream": "/product-item/黃色小鴨-1876",
  "black-knight-ice-cream": "/product-item/黑爵士-207",
  "berry-melody": "/product-item/莓麗朵-245",
  "souvenir-bean-tower": "/product-item/豆塔禮盒",
  "souvenir-pork-floss": "/product-item/森森肉鬆餅",
  "souvenir-palmier-10": "/product-item/souvenir-palmier-10",
  "souvenir-almond-layer": "/product-item/鈕扣牛軋餅",
  "souvenir-butter-cake": "/product-item/太陽餅禮盒",
  "souvenir-egg-roll": "/product-item/手工蛋捲",
  "souvenir-button-nougat": "/product-item/鈕扣餅乾",
  "souvenir-dacquoise": "/product-item/鳳梨酥禮盒",
  "souvenir-pineapple-cake": "/product-item/土鳳梨酥禮盒",
  "souvenir-daifuku": "/product-item/日式大福禮盒",
  "玫瑰鹽綜合蛋黃酥禮盒": "/product-item/玫瑰鹽綜合蛋黃酥禮盒",
  ...Object.fromEntries(ACTIVE_NEW_IMAGE_PRODUCT_RECORDS
    .filter((record) => !["new-souvenir-image-02", "new-souvenir-image-03", "new-souvenir-image-04"].includes(record.id))
    .map((record) => [record.id, record.path])),
};

function productIdForDetailPath(localPath) {
  const topHousePrefix = `${TOP_HOUSE_PRODUCT_PATH_PREFIX}/`;
  if (localPath.startsWith(topHousePrefix)) {
    const topHouseId = localPath.slice(topHousePrefix.length).replace(/\/+$/, "");
    if (TOP_HOUSE_PRODUCT_BY_ID.has(topHouseId)) return topHouseId;
  }
  const match = Object.entries(STOREFRONT_PRODUCT_ID_PATHS).find(([, productPath]) => productPath === localPath);
  if (match?.[0]) return match[0];
  const knownRecordId = AUTOMATIC_PRODUCT_DETAIL_RECORDS.find((record) => record.path === localPath)?.id
    || DYNAMIC_PRODUCT_DETAIL_RECORDS.find((record) => record.path === localPath)?.id
    || "";
  if (knownRecordId) return knownRecordId;
  const routeSegment = decodeURIComponent(localPath.split("/").filter(Boolean).pop() || "");
  return /^[-a-z0-9]+$/i.test(routeSegment) ? routeSegment : "";
}

function productDetailTitleForPath(localPath) {
  const topHouseId = productIdForDetailPath(localPath);
  if (topHouseId && TOP_HOUSE_PRODUCT_BY_ID.has(topHouseId)) {
    const record = TOP_HOUSE_PRODUCT_BY_ID.get(topHouseId);
    return TOP_HOUSE_CARD_DETAILS.get(topHouseId)?.title || record[0];
  }
  const souvenir = SOUVENIR_PRODUCTS.find(([, href]) => href === localPath);
  if (souvenir) return stripTags(souvenir[0]);
  const newImageProduct = NEW_IMAGE_PRODUCT_BY_ID.get(topHouseId);
  if (newImageProduct) return newImageProduct.title;
  const automaticProduct = AUTOMATIC_PRODUCT_DETAIL_BY_ID.get(topHouseId);
  if (automaticProduct) return automaticProduct.title;
  const dynamicProduct = DYNAMIC_PRODUCT_DETAIL_BY_ID.get(topHouseId);
  if (dynamicProduct) return dynamicProduct.title;
  const cake = CAKE_PRODUCT_RECORDS.find((product) => product.path === localPath);
  return cake?.title || "商品";
}

function productHeadingForPath(localPath, html = "") {
  const mapped = productDetailTitleForPath(localPath);
  if (mapped !== "商品") return mapped;
  const pageTitle = decodeEntities((String(html).match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || "")
    .replace(/\s+[–|-]\s+森森點心坊\s*$/i, "").trim();
  return pageTitle || "商品";
}

function productFallbackForPath(localPath) {
  const productId = productIdForDetailPath(localPath);
  const record = productId ? TOP_HOUSE_PRODUCT_BY_ID.get(productId) : null;
  if (!record) return null;
  const [recordTitle, image, price] = record;
  const details = TOP_HOUSE_CARD_DETAILS.get(productId) || {};
  const variant = topHouseHeroVariantForPath(localPath);
  const categorySuffix = variant === "boston"
    ? "波士頓派系列"
    : variant === "bear"
    ? productId.includes("little-bear") ? "小熊禮盒" : productId.includes("big-bear") ? "大熊禮盒" : "大熊／小熊禮盒"
    : variant === "country" ? "鄉村乳酪禮盒"
    : variant === "round-pie" ? "圓圓派"
    : variant === "long-cake" ? "彌月長條蛋糕"
    : variant === "pairing" ? "搭配單品"
    : "頂家彌月專區";
  return {
    id: productId,
    title: details.title || recordTitle,
    url: `${TOP_HOUSE_PRODUCT_PATH_PREFIX}/${productId}/`,
    cat: `頂家彌月｜${categorySuffix}`,
    price: `$${Number(price || 0).toFixed(2)}`,
    priceValue: Number(price || 0),
    originalPrice: Number(details.originalPrice || price || 0),
    quantity: 25,
    img: `/images/${image}`,
    images: [`/images/${image}`],
    desc: details.description || `彌月${categorySuffix}。`,
    spec: "",
    size: "",
    storage: "",
    other: "",
    variants: {
      sizes: {},
      ...(BOSTON_FLAVOR_PRODUCT_IDS.has(productId)
        ? { flavors: ["P2 草莓", "P3 藍莓", "P4 香草", "P5 焦糖", "P6 雙倍可可", "P7 檸檬"], flavorCount: 1 }
        : {}),
    },
    published: true,
  };
}

function productDetailDataAttributes(localPath) {
  const includeTopHouseProducts = localPath.startsWith(`${TOP_HOUSE_PRODUCT_PATH_PREFIX}/`);
  const productId = productIdForDetailPath(localPath);
  const fallback = productFallbackForPath(localPath);
  const fallbackAttribute = fallback ? ` data-product-fallback="${escapeAttr(JSON.stringify(fallback))}"` : "";
  return `data-product-id="${escapeAttr(productId)}" data-product-paths="${escapeAttr(JSON.stringify(storefrontProductPathMap({ includeTopHouseProducts })))}"${fallbackAttribute}`;
}

function topHouseHeroVariantForPath(localPath) {
  const id = String(localPath || "").split("/").filter(Boolean).pop() || "";
  if (id === "top-house-boston-classic" || /^top-house-pa\d+-boston-gift$/.test(id)) return "boston";
  if (/^top-house-[bc]\d+-(?:big|little)-bear$/.test(id)) return "bear";
  if (/^top-house-l\d+-country-cheese$/.test(id)) return "country";
  if (/^top-house-k\d+-(?:creme-brulee|pistachio-marble|cheesecake|light-cheesecake|belgian-chocolate|lemon-cheesecake)$/.test(id)) return "round-pie";
  if (/^top-house-a\d+-/.test(id)) return "long-cake";
  if (id.startsWith("top-house-pairing-")) return "pairing";
  return "default";
}

function topHouseHeroTitleForPath(localPath) {
  return {
    boston: "彌月禮盒",
    bear: "大熊/小熊禮盒",
    country: "鄉村乳酪禮盒",
    "round-pie": "圓圓派",
    "long-cake": "彌月長條蛋糕",
    pairing: "搭配單品",
    default: "頂家彌月專區",
  }[topHouseHeroVariantForPath(localPath)];
}

function productDetailShell({ localPath, kind = "cake" }) {
  const souvenir = kind === "souvenir";
  const longCake = localPath.includes("long-cake") || localPath.includes("長條蛋糕") || (kind === "top-house" && topHouseHeroVariantForPath(localPath) === "long-cake");
  const birthdayCake = kind === "cake" && (
    CAKE_PRODUCT_CATEGORY_LABELS.get(localPath) === "所有蛋糕, 生日蛋糕"
    || localPath.includes("生日蛋糕")
  );
  const topHouse = kind === "top-house";
  const topHouseHeroClass = topHouse ? ` top-house-hero-${topHouseHeroVariantForPath(localPath)}` : "";
  const pageClass = souvenir
    ? "product-detail-template bean-tart-product-page souvenir-product-page"
    : topHouse
    ? `product-detail-template top-house-product-page${topHouseHeroClass}`
    : `product-detail-template cake-product-page${birthdayCake ? " birthday-cake-product-page" : ""}${longCake ? " long-cake-product-page" : ""}${topHouse ? ` top-house-product-page${topHouseHeroClass}` : ""}`;
  const fallback = productFallbackForPath(localPath);
  const initialTitle = fallback?.title || "商品資料載入中…";
  const initialImages = fallback?.images || [];
  const initialDescription = fallback?.desc || "商品資料載入中…";
  const initialSize = "—";
  const initialStorage = "—";
  const initialDietary = "—";
  const souvenirIcon = souvenir
    ? '<div class="souvenir-detail-icon" aria-hidden="true"><img src="/images/icon-cupcake.webp" alt=""></div>'
    : "";
  return `<section class="emerald-product-page ${pageClass}" data-product-kind="${escapeAttr(kind)}" ${productDetailDataAttributes(localPath)}>
    ${souvenirIcon}
    <section class="emerald-product-feature" aria-labelledby="product-detail-title">
      <div class="product-detail-gallery" data-product-gallery>${initialImages.length ? initialImages.map((image, index) => `<img src="${escapeAttr(image)}" alt="${escapeAttr(initialTitle)}${index ? ` 商品圖片 ${index + 1}` : ""}" loading="lazy">`).join("") : `<p class="product-detail-loading">商品圖片載入中…</p>`}</div>
      <div class="emerald-product-copy">
        <h2 id="product-detail-title" data-product-title>${escapeHtml(initialTitle)}</h2>
        <div class="emerald-product-description" data-product-description><span>產品說明</span><p data-product-description-value>${escapeHtml(initialDescription)}</p></div>
        <p class="emerald-product-emphasis" data-product-emphasis hidden></p>
        <hr class="product-detail-spec-divider" hidden>
        <dl class="emerald-product-specs" data-product-specs>
          <div><dt>商品尺寸</dt><dd data-product-size>${escapeHtml(initialSize)}</dd></div>
          <div><dt>保存方式</dt><dd data-product-storage>${escapeHtml(initialStorage)}</dd></div>
          <div><dt>其他</dt><dd data-product-other>${escapeHtml(initialDietary)}</dd></div>
        </dl>
        <p class="emerald-product-note" data-product-note hidden></p>
        <div class="emerald-product-badge" data-product-dietary hidden><img data-product-dietary-image alt=""></div>
        <div data-product-purchase-slot></div>
      </div>
    </section>
    <div class="emerald-share" data-product-share><div><span>Share</span><b aria-hidden="true">f</b><b aria-hidden="true">𝕏</b><b aria-hidden="true">in</b><b aria-hidden="true">p</b></div><div class="emerald-likes" aria-label="0 個喜歡">♡ <span data-product-likes>0</span></div></div>
    <section class="emerald-related" data-product-related aria-labelledby="product-related-title"><h2 id="product-related-title">相關</h2><div class="emerald-related-carousel" data-related-carousel><button class="emerald-related-control emerald-related-control-previous" type="button" data-related-previous aria-label="相關商品向左滑動">‹</button><div class="emerald-related-grid" data-related-track><p class="product-detail-loading">更多彌月商品</p></div><button class="emerald-related-control emerald-related-control-next" type="button" data-related-next aria-label="相關商品向右滑動">›</button></div></section>
  </section>`;
}

const SOUVENIR_PRODUCT_PATHS = new Set(SOUVENIR_PRODUCTS.map(([, href]) => href));
const SOUVENIR_PRODUCT_DATA = new Map(SOUVENIR_PRODUCTS.map(([title, href, image, likes]) => [href, { title, image, likes }]));
// Keep a compatibility route for the misspelled URL that has been shared previously.
const PRODUCT_ROUTE_ALIASES = new Map([
  ["/product-item/法式蝶蝨酥-1657", "/product-item/法式蝴蝶酥-1657"],
  ["/product-item/rose-salt-egg-yolk-gift", "/product-item/玫瑰鹽蛋黃酥禮盒"],
  ["/隱私權條件", "/隱私權條款"],
]);

function souvenirPageContent() {
  const cards = SOUVENIR_PRODUCTS.map(([title, href, image, likes]) => `<article class="souvenir-card"><a class="souvenir-card-link" href="${escapeAttr(href)}"><img src="/images/${escapeAttr(image)}" alt="${escapeAttr(title)}"><div class="souvenir-card-meta"><div class="souvenir-card-title"><h2>${escapeHtml(title)}</h2></div><span class="souvenir-likes" aria-label="收藏 ${likes} 次"><span aria-hidden="true">♡</span> ${likes}</span></div></a><button class="souvenir-add-cart" type="button" data-souvenir-add-cart="${escapeAttr(title)}">加入購物車</button></article>`).join("");
  return `<section class="souvenir-page"><section class="souvenir-products"><img class="souvenir-icon" src="/images/icon-cupcake.png" alt=""><div class="souvenir-grid">${cards}</div></section></section>
  <script>
  (() => {
    document.querySelectorAll("[data-souvenir-add-cart]").forEach((button) => {
      button.addEventListener("click", async (event) => {
        event.preventDefault();
        event.stopPropagation();
        const original = button.textContent;
        button.disabled = true;
        button.textContent = "加入中…";
        try {
          const response = await fetch("/api/cart/add", { method: "POST", credentials: "include", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: button.dataset.souvenirAddCart, qty: 1 }) });
          const data = await response.json().catch(() => ({}));
          if (!response.ok) throw new Error(data.error || "加入購物車失敗。");
          button.textContent = "已加入購物車";
          document.querySelector(".cart-trigger")?.click();
        } catch (error) {
          button.textContent = error.message;
          window.setTimeout(() => { button.textContent = original; }, 1800);
        } finally {
          button.disabled = false;
        }
      });
    });
  })();
  </script>`;
}

function customerPageContent(route = "login") {
  const isDashboard = route === "dashboard";
  const isRegister = route === "register";
  const loginHidden = isDashboard ? " hidden" : "";
  const appHidden = isDashboard ? "" : " hidden";
  const authContent = isRegister
    ? `<section class="account-login-card"><h1><span></span>註冊會員</h1><form class="account-form" data-account-register><label><span>姓名 <b>*</b></span><input name="name" required autocomplete="name" placeholder="請輸入姓名"></label><label><span>電子信箱 <b>*</b></span><input name="email" type="email" required autocomplete="email" placeholder="請輸入電子信箱"></label><label><span>電話</span><input name="phone" type="tel" autocomplete="tel" placeholder="請輸入電話"></label><p>送出後請到信箱開啟驗證連結，再設定密碼。</p><label class="account-consent"><input name="termsAccepted" type="checkbox" value="true" required><span>我同意網站<a href="/%e9%9a%b1%e7%A7%81%e6%ac%8a%e6%a2%9d%e6%ac%be/">隱私權政策</a></span></label><div class="account-auth-actions"><button class="save-btn" type="submit">註冊</button></div><p class="account-auth-switch">已經有會員帳號？ <a data-login-link href="/customer/admin/">登入</a></p></form></section>`
    : `<section class="account-login-card"><h1><span></span>會員登入</h1><form class="account-form" data-account-login><label><span>帳號或電子信箱 <b>*</b></span><input name="login" type="text" required autocomplete="username" placeholder="請輸入帳號或電子信箱"></label><label><span>密碼 <b>*</b></span><div class="password-field"><input name="password" type="password" required autocomplete="current-password" placeholder="請輸入密碼"><button class="password-toggle" type="button" data-password-toggle aria-label="顯示密碼" aria-pressed="false" title="顯示密碼"><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6S2 12 2 12Z"></path><circle cx="12" cy="12" r="2.5"></circle></svg></button></div></label><div class="account-auth-actions"><button class="save-btn" type="submit">登入</button><div class="account-auth-divider"><span>或</span></div><a class="line-login-button" data-line-login href="/api/auth/line/start"><span aria-hidden="true">LINE</span>使用 LINE 快速登入</a></div><p class="account-auth-switch">還沒有會員帳號？ <a data-register-link href="/customer/admin/register/">註冊</a></p></form></section>`;
  return `<section class="account-shell" data-store-account data-account-route="${route}">
    <div class="account-layout">
      <aside class="account-sidebar">
        <a class="account-brand" href="/"><span class="account-brand-mark">S</span><span><b>森森點心坊</b><small>會員中心</small></span></a>
        <div class="account-user-card"><span class="account-avatar" data-account-avatar aria-hidden="true">S</span><div><strong data-sidebar-user>會員您好</strong><small>SenSen Bakery</small></div></div>
        <button class="account-menu-toggle" type="button" aria-expanded="false" aria-controls="account-navigation"><span class="account-menu-icon" aria-hidden="true"><i></i><i></i><i></i></span><span>會員選單</span><b>⌄</b></button>
        <nav class="account-nav" id="account-navigation" aria-label="會員功能">
          <a class="account-side-link" href="/"><span>⌂</span>首頁</a>
          <a class="account-side-link" href="/產品介紹/"><span>▦</span>產品介紹</a>
          <a class="account-side-link" href="/聯絡我們/"><span>◎</span>聯絡我們</a>
          <span class="account-side-divider"></span>
          <button type="button" data-account-tab="overview" class="active"><span>▦</span>帳戶總覽</button>
          <button type="button" data-account-tab="orders"><span>☷</span>我的訂單 <em data-sidebar-order-count></em></button>
          <button type="button" data-account-tab="points"><span>◎</span>紅利點數</button>
          <button type="button" data-account-tab="address"><span>⌖</span>收件地址</button>
          <button type="button" data-account-tab="profile"><span>●</span>會員資料</button>
          <a class="account-side-link account-mobile-store-link" href="/"><span>↩</span>返回森森官網</a>
          <button type="button" class="account-mobile-logout" data-account-logout><span>↪</span>登出</button>
        </nav>
        <div class="account-sidebar-footer"><a href="/">返回森森官網</a><button type="button" data-account-logout>登出</button></div>
      </aside>
      <div class="account-content">
        <div class="account-topbar"><span>會員中心 / <b data-account-title>帳戶總覽</b></span></div>
        <div id="account-message" role="status"></div>
        <div data-account-panel="login" class="account-auth-grid account-auth-single"${loginHidden}>
          ${authContent}
        </div>
        <div data-account-panel="app"${appHidden}><div class="account-heading"><p class="account-kicker">MEMBER DASHBOARD</p><h1>歡迎回來，<span data-user-name></span></h1><p class="account-desc" data-user-email></p></div><section class="content-section account-overview-section" data-account-section="overview"><div class="section-title"><div><p class="account-kicker">ACTIVITY</p><h2>Recent Orders</h2></div><button type="button" data-account-tab-link="orders">查看全部訂單</button></div><div data-account-orders></div></section><div class="account-lower-grid"><section class="content-section account-preview-card"><h2>Saved Address</h2><p data-address-preview>尚未儲存收件地址。</p><button type="button" data-account-tab-link="address">編輯地址</button></section><section class="content-section account-preview-card"><h2>物流 Shipping</h2><p>查看取貨日期與訂單物流狀態。</p><button type="button" data-account-tab-link="orders">查看訂單</button></section></div><section class="content-section account-points-section" data-account-section="points" hidden><div class="section-title"><div><p class="account-kicker">MEMBER REWARDS</p><h2>紅利點數</h2></div><button type="button" data-account-points-refresh>重新整理</button></div><div class="account-points-balance"><div><span>目前可用點數</span><strong data-points-balance>0</strong><small>點</small></div><p data-points-message>點數累積與兌換規則依森森點心坊公告為準。</p></div><div class="account-points-history"><div class="section-title"><div><p class="account-kicker">POINT HISTORY</p><h3>點數明細</h3></div></div><div data-points-transactions><p>目前尚無點數紀錄。</p></div></div></section><section class="content-section" data-account-section="profile" hidden><div class="section-title"><div><p class="account-kicker">ACCOUNT</p><h2>會員資料</h2></div></div><form class="account-form" data-profile-form><label>姓名<input name="name" required></label><label>電子信箱<input name="email" type="email" required></label><label>電話<input name="phone"></label><button class="save-btn" type="submit">儲存資料</button></form></section><section class="content-section" data-account-section="address" hidden><div class="section-title"><div><p class="account-kicker">DELIVERY</p><h2>收件地址</h2></div></div><form class="account-form" data-address-form><label>收件人<input name="fullName"></label><label>電話<input name="phone"></label><label>地址<input name="address"></label><label>城市<input name="city"></label><label>郵遞區號<input name="zip"></label><button class="save-btn" type="submit">儲存地址</button></form></section><section class="content-section" data-account-section="orders" hidden><div class="section-title"><div><p class="account-kicker">HISTORY</p><h2>我的訂單</h2></div></div><div data-account-orders-full></div></section></div>
      </div>
    </div>
  </section>
  <script>${accountScript()}</script><script src="/assets/account-security.js"></script>`;
}

function securityPageContent() {
  return `<section class="store-page"><div class="store-page-card" data-security-page><p class="eyebrow">SENSEN BAKERY</p><h1>帳號安全</h1><form class="account-form"></form><p data-security-message role="status"></p><a href="/customer/admin/">返回會員登入</a></div></section><script src="/assets/account-security.js"></script>`;
}

function checkoutPageContent() {
  return `<section class="checkout-hero"><div class="checkout-hero-inner"><p class="eyebrow">SENSEN BAKERY</p><h1>Checkout</h1><p>完成森森點心坊的訂單。</p></div></section>
    <section class="checkout-layout" data-checkout-page>
    <div class="checkout-edit-step" data-checkout-edit-step>
    <div class="checkout-layout-grid">
      <div class="checkout-main">
        <section class="checkout-details-panel"><p class="eyebrow">ORDER INFORMATION</p><h2>Your Details</h2><div class="checkout-form-grid">
          <label class="checkout-field">姓名 *<input data-checkout-name autocomplete="name" required placeholder="請輸入姓名"></label><label class="checkout-field">電子信箱 *<input data-checkout-email type="email" autocomplete="email" required placeholder="請輸入電子信箱"></label><label class="checkout-field">聯絡電話 *<input data-checkout-phone type="tel" autocomplete="tel" required placeholder="請輸入聯絡電話"></label><label class="checkout-field">物流方式 *<select data-checkout-shipping><option value="pickup">門市自取（免運）</option><option value="frozen">冷藏宅配（依商品類別與數量計算）</option></select></label><label class="checkout-field checkout-field-wide">國家／地區 *<select data-checkout-country><option>Taiwan</option></select></label><div class="checkout-pickup-fields checkout-field-wide" data-checkout-pickup-fields><label class="checkout-field">取貨門市 *<select data-checkout-pickup-store required><option value="">請選擇取貨門市</option><option value="文龍店">文龍店</option><option value="新富店">新富店</option><option value="澄和店">澄和店</option><option value="博愛店">博愛店</option></select></label><label class="checkout-field">取貨時間 *<select data-checkout-pickup-time required><option value="">請選擇取貨時間</option><option value="13:00">13:00</option><option value="13:30">13:30</option><option value="14:00">14:00</option><option value="14:30">14:30</option><option value="15:00">15:00</option><option value="15:30">15:30</option><option value="16:00">16:00</option><option value="16:30">16:30</option><option value="17:00">17:00</option><option value="17:30">17:30</option><option value="18:00">18:00</option></select></label></div>
          <label class="checkout-field checkout-field-wide">地址<input data-checkout-address autocomplete="street-address" placeholder="請輸入地址"></label><div class="checkout-delivery-fields checkout-field-wide" data-checkout-delivery-fields hidden><label class="checkout-field">縣市／區域<input data-checkout-city autocomplete="address-level2" placeholder="例如：台北市"></label><label class="checkout-field">郵遞區號<input data-checkout-zip autocomplete="postal-code" placeholder="郵遞區號"></label></div>
          <label class="checkout-field checkout-field-wide">給店家的備註<textarea data-checkout-note rows="4" placeholder="例如：蛋糕牌文字、配送提醒"></textarea></label>
        </div><p class="checkout-account-hint">需要修改姓名、地址或電話？請返回會員中心的 Account Details / Addresses 更新。</p><p class="checkout-form-message" data-checkout-submit-message role="status"></p><button class="checkout-submit checkout-submit-mobile" type="button" data-checkout-submit>檢視並確認訂單</button></section>
      </div>
      <aside class="checkout-sidebar"><section class="checkout-order-card"><div class="checkout-card-heading"><h2>Your Order</h2><button class="checkout-edit-cart" type="button" data-checkout-cart-trigger aria-controls="sensen-cart-drawer" aria-expanded="false">✎ 編輯購物車</button></div><div class="checkout-coupon"><input data-checkout-coupon type="text" placeholder="優惠碼" autocomplete="off"><button type="button" data-checkout-apply-coupon>套用優惠碼</button></div><p class="checkout-form-message" data-checkout-quote-message role="status"></p><div class="checkout-items" data-checkout-items><p>正在讀取購物車內容…</p></div><div class="checkout-pickup-card"><span class="checkout-calendar" aria-hidden="true">▣</span><div><span>取貨／配送日期</span><strong data-checkout-pickup-label>請稍候…</strong></div><input data-checkout-pickup type="date" required aria-label="取貨／配送日期"></div><div class="checkout-summary"><div><span>商品小計</span><strong data-checkout-subtotal>$0.00</strong></div><div><span>運費</span><strong data-checkout-shipping-fee>$0.00</strong></div><div data-checkout-discount-row hidden><span>折扣</span><strong data-checkout-discount>-$0.00</strong></div><div class="checkout-total"><span>Total</span><strong data-checkout-total>$0.00</strong></div></div><p class="checkout-form-message" data-checkout-submit-message-secondary role="status"></p><button class="checkout-submit" type="button" data-checkout-submit>檢視並確認訂單</button><button class="checkout-back" type="button" data-checkout-cart-trigger aria-controls="sensen-cart-drawer" aria-expanded="false">返回購物車</button></section></aside>
    </div></div>
    <section class="checkout-review" data-checkout-review hidden aria-labelledby="checkout-review-title" tabindex="-1"><div class="checkout-review-card"><p class="eyebrow">ORDER REVIEW</p><h2 id="checkout-review-title">確認訂單</h2><p class="checkout-review-intro">請確認商品、金額與取貨／配送資料，確認後將前往 LINE Pay 付款。</p><div class="checkout-review-block"><h3>訂購商品</h3><div class="checkout-review-items" data-checkout-review-items></div></div><div class="checkout-review-block"><h3>取貨／配送資料</h3><dl class="checkout-review-details" data-checkout-review-details></dl></div><div class="checkout-review-block"><h3>金額明細</h3><div class="checkout-review-summary" data-checkout-review-summary></div></div><p class="checkout-form-message" data-checkout-review-message role="status"></p><div class="checkout-review-actions"><button class="checkout-back" type="button" data-checkout-edit>返回修改</button><button class="checkout-submit" type="button" data-checkout-confirm>確認訂單並前往 LINE Pay</button></div></div></section>
    </section>${checkoutPageScript()}`;
}

function ordersPageContent() {
  return `<section class="store-page"><div class="store-page-card"><p class="eyebrow">SENSEN BAKERY</p><h1>我的訂單</h1><div data-orders-page><p>正在讀取訂單資料…</p></div><a class="button" href="/customer/admin/">返回會員中心</a></div></section>${ordersPageScript()}`;
}

function accountScript() {
  return `(() => {
    const api = async (path, options = {}) => { const response = await fetch(path, { ...options, credentials: "include", headers: { Accept: "application/json", ...(options.body ? { "Content-Type": "application/json" } : {}) } }); const data = await response.json().catch(() => ({})); if (!response.ok) { const error = new Error(data.error || "會員服務暫時無法使用。"); error.status = response.status; throw error; } return data; };
    const root = document.querySelector("[data-store-account]"), message = document.querySelector("#account-message"), login = document.querySelector("[data-account-panel=login]"), app = document.querySelector("[data-account-panel=app]"), loginForm = document.querySelector("[data-account-login]"), registerForm = document.querySelector("[data-account-register]"), profileForm = document.querySelector("[data-profile-form]"), addressForm = document.querySelector("[data-address-form]"), pointsBalance = document.querySelector("[data-points-balance]"), pointsMessage = document.querySelector("[data-points-message]"), pointsTransactions = document.querySelector("[data-points-transactions]"), accountAvatar = document.querySelector("[data-account-avatar]"); let user = null, orders = [];
    const returnTo = (() => { const value = new URLSearchParams(window.location.search).get("return"); try { const url = value ? new URL(value, window.location.origin) : null; return value && value.startsWith("/") && !value.startsWith("//") && url?.origin === window.location.origin ? value : "/customer/admin/backup/"; } catch (_) { return "/customer/admin/backup/"; } })();
    const authParams = new URLSearchParams(window.location.search);
    const lineLoginError = { LINE_LOGIN_NOT_CONFIGURED: "LINE 快速登入尚未完成設定，請先使用帳號密碼登入。", LINE_LOGIN_CANCELLED: "您已取消 LINE 登入。", LINE_LOGIN_STATE_INVALID: "LINE 登入已逾時，請重新操作。", LINE_LOGIN_CODE_INVALID: "LINE 登入授權無效，請重新操作。", LINE_LOGIN_TOKEN_INVALID: "LINE 登入驗證失敗，請稍後再試。", LINE_LOGIN_ID_TOKEN_INVALID: "LINE 帳戶驗證失敗，請稍後再試。", LINE_LOGIN_ACCOUNT_FAILED: "LINE 會員建立失敗，請稍後再試。" };
    const showMessage = (text, error = false) => { message.textContent = text || ""; message.className = text ? (error ? "account-error" : "account-success") : ""; };
    const readableError = (error, fallback) => { const text = String(error?.message || ""); return !text || text === "Failed to fetch" || text === "Load failed" || text === "操作失敗。" ? fallback : text; };
    const escapeHtml = value => String(value ?? "").replace(/[&<>\"']/g, char => char === "&" ? "&amp;" : char === "<" ? "&lt;" : char === ">" ? "&gt;" : char === String.fromCharCode(34) ? "&quot;" : "&#39;");
    const statusLabels = { pending: "待付款", pending_payment: "待付款", processing: "處理中", shipped: "已出貨", ready_for_pickup: "待取貨", picked_up: "已取貨", completed: "已完成", cancelled: "已取消", created: "已建立" };
    const shippingLabels = { pickup: "門市自取", home: "宅配", frozen: "冷藏宅配" };
    const parseOrderDate = value => { const text = String(value || "").trim(); if (!text) return null; const normalized = /^\\d{4}-\\d{2}-\\d{2} \\d{2}:\\d{2}:\\d{2}(?:\\.\\d+)?$/.test(text) ? text.replace(" ", "T") + "Z" : text; const date = new Date(normalized); return Number.isNaN(date.getTime()) ? null : date; };
    const formatOrderDate = value => { const date = parseOrderDate(value); return date ? new Intl.DateTimeFormat("zh-TW", { timeZone: "Asia/Taipei", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", hour12: false }).format(date) : ""; };
    const formatFulfillmentDate = value => value ? String(value).slice(0, 10) : "";
    const renderOrders = target => { target.innerHTML = orders.length ? orders.map(order => { const details = [shippingLabels[order.shippingMethod] || order.shippingMethod || "", formatOrderDate(order.createdAt) ? "下單：" + formatOrderDate(order.createdAt) : "", formatFulfillmentDate(order.fulfillmentDate) ? "取貨／配送：" + formatFulfillmentDate(order.fulfillmentDate) : "", order.trackingNumber ? "物流單號：" + order.trackingNumber : ""].filter(Boolean); return '<div class="order-row"><div class="order-row-main"><b>#' + escapeHtml(String(order.id).slice(0, 12)) + '</b>' + (details.length ? '<small class="order-details">' + escapeHtml(details.join(" · ")) + '</small>' : '') + '</div><span class="status">' + escapeHtml(statusLabels[order.status] || order.status || "已建立") + '</span><strong>$' + Number(order.total || 0).toFixed(2) + '</strong>' + (order.paymentStatus !== "paid" && ["created", "pending", "pending_payment"].includes(order.status) ? '<a href="/orders/?order=' + encodeURIComponent(order.id) + '">前往付款</a>' : '') + '</div>'; }).join("") : "<p>目前沒有訂單。</p>"; };
    const renderPoints = data => { const balance = Number(data.points || 0); if (pointsBalance) pointsBalance.textContent = balance.toLocaleString("zh-TW"); if (pointsMessage) { const rule = data.rule; pointsMessage.textContent = data.pointsError || (!rule ? "點數累積與兌換規則依森森點心坊公告為準。" : (rule.enabled ? rule.description + "（每消費 NT$" + Number(rule.spendAmount || 0).toLocaleString("zh-TW") + " 可獲得 " + Number(rule.earnPoints || 0).toLocaleString("zh-TW") + " 點；每 " + Number(rule.redeemPoints || 0).toLocaleString("zh-TW") + " 點折抵 NT$" + Number(rule.redeemAmount || 0).toLocaleString("zh-TW") + "。）" : "目前尚未啟用紅利點數累積；" + rule.description)); } if (pointsTransactions) { const transactions = Array.isArray(data.transactions) ? data.transactions : []; pointsTransactions.innerHTML = transactions.length ? transactions.map(item => { const points = Number(item.points || 0); const sign = points > 0 ? "+" : ""; const date = formatOrderDate(item.createdAt); return '<div class="point-row"><div><strong>' + escapeHtml(item.description || "點數異動") + '</strong>' + (date ? '<small>' + escapeHtml(date) + '</small>' : '') + '</div><b class="' + (points < 0 ? "is-negative" : "") + '">' + sign + points.toLocaleString("zh-TW") + ' 點</b></div>'; }).join("") : "<p>目前尚無點數紀錄。</p>"; } };
    const render = data => { user = data.user; orders = (data.orders || []).slice().sort((left, right) => (parseOrderDate(right.createdAt)?.getTime() || 0) - (parseOrderDate(left.createdAt)?.getTime() || 0)); login.hidden = true; app.hidden = false; document.querySelector("[data-user-name]").textContent = user.name || "會員"; document.querySelector("[data-sidebar-user]").textContent = user.name || "會員您好"; document.querySelector("[data-user-email]").textContent = user.email || ""; document.querySelector("[data-sidebar-order-count]").textContent = orders.length ? "(" + orders.length + ")" : ""; const lineProfile = user.lineProfile || {}; if (accountAvatar) accountAvatar.innerHTML = lineProfile.pictureUrl ? '<img src="' + escapeHtml(lineProfile.pictureUrl) + '" alt="">' : "S"; profileForm.elements.name.value = user.name || ""; profileForm.elements.email.value = user.email || ""; profileForm.elements.phone.value = user.phone || ""; const address = data.address || {}; ["fullName", "phone", "address", "city", "zip"].forEach(key => { addressForm.elements[key].value = address[key] || ""; }); const addressText = [address.address, address.city, address.zip].filter(Boolean).join("，"); document.querySelector("[data-address-preview]").textContent = addressText || "尚未儲存收件地址。"; renderOrders(document.querySelector("[data-account-orders]")); renderOrders(document.querySelector("[data-account-orders-full]")); renderPoints(data); api("/api/cart").then(cart => { const count = (cart.items || []).reduce((sum, item) => sum + Number(item.qty || 0), 0); document.querySelectorAll("[data-cart-count]").forEach(item => { item.textContent = count; }); }); };
    const loadAllOrders = async () => { const orders = []; for (let page = 1; ; page += 1) { const result = await api("/api/orders?page=" + page + "&pageSize=100"); orders.push(...(result.orders || [])); if (page >= Math.max(1, Number(result.pagination?.totalPages || 1))) return { orders }; } };
    const load = async (showError = false) => { try { const me = await api("/api/me"); const ordersData = await loadAllOrders(); const pointsData = await api("/api/points").catch(error => ({ points: 0, transactions: [], pointsError: readableError(error, "紅利點數暫時無法載入。") })); render({ ...me, ...ordersData, ...pointsData }); return true; } catch (error) { login.hidden = false; app.hidden = true; if (showError) showMessage(error.status === 401 ? "請先登入會員中心。" : readableError(error, "會員資料暫時無法載入，請重新整理頁面後再試。"), true); return false; } };
    const authReturn = new URLSearchParams(window.location.search).get("return");
    const updateAuthLink = (selector, path) => { const link = document.querySelector(selector); if (link && authReturn) link.href = path + "?return=" + encodeURIComponent(authReturn); };
    updateAuthLink("[data-register-link]", "/customer/admin/register/");
    updateAuthLink("[data-login-link]", "/customer/admin/");
    const lineLoginLink = document.querySelector("[data-line-login]");
    if (lineLoginLink) lineLoginLink.href = "/api/auth/line/start?return=" + encodeURIComponent(returnTo);
    if (authParams.get("line_error")) showMessage(lineLoginError[authParams.get("line_error")] || "LINE 登入失敗，請稍後再試。", true);
    document.querySelectorAll("[data-password-toggle]").forEach(toggle => { const input = toggle.closest(".password-field")?.querySelector("input"); if (!input) return; toggle.addEventListener("click", () => { const visible = input.type === "password"; input.type = visible ? "text" : "password"; toggle.setAttribute("aria-pressed", String(visible)); const label = visible ? "隱藏密碼" : "顯示密碼"; toggle.setAttribute("aria-label", label); toggle.title = label; }); });
    loginForm?.addEventListener("submit", async event => { event.preventDefault(); const form = new FormData(event.currentTarget), button = event.currentTarget.querySelector("button[type=submit]"); button.disabled = true; button.textContent = "登入中…"; showMessage(""); try { await api("/api/login", { method: "POST", body: JSON.stringify({ login: String(form.get("login") || "").trim(), password: form.get("password") }) }); window.location.assign(returnTo); } catch (error) { showMessage(readableError(error, "登入服務暫時無法使用，請稍後再試。"), true); button.disabled = false; button.textContent = "登入"; } });
    registerForm?.addEventListener("submit", async event => { event.preventDefault(); const form = new FormData(event.currentTarget), button = event.currentTarget.querySelector("button[type=submit]"); button.disabled = true; button.textContent = "註冊中…"; showMessage(""); try { const registration = await api("/api/register", { method: "POST", body: JSON.stringify(Object.fromEntries(form)) }); showMessage(registration.message || "請查看信箱中的驗證連結。", false); button.disabled = false; button.textContent = "註冊"; } catch (error) { showMessage(readableError(error, "註冊服務暫時無法使用，請稍後再試。"), true); button.disabled = false; button.textContent = "註冊"; } });
    profileForm?.addEventListener("submit", async event => { event.preventDefault(); try { const data = await api("/api/me", { method: "PUT", body: JSON.stringify(Object.fromEntries(new FormData(event.currentTarget))) }); showMessage("會員資料已更新。"); user = data.user; document.querySelector("[data-user-name]").textContent = user.name || "會員"; document.querySelector("[data-sidebar-user]").textContent = user.name || "會員您好"; } catch (error) { showMessage(readableError(error, "會員資料更新失敗，請稍後再試。"), true); } });
    addressForm?.addEventListener("submit", async event => { event.preventDefault(); try { await api("/api/address", { method: "PUT", body: JSON.stringify(Object.fromEntries(new FormData(event.currentTarget))) }); showMessage("收件地址已更新。"); } catch (error) { showMessage(readableError(error, "收件地址更新失敗，請稍後再試。"), true); } });
    const switchTab = tab => { document.querySelectorAll("[data-account-tab]").forEach(item => item.classList.toggle("active", item.dataset.accountTab === tab)); document.querySelectorAll("[data-account-section]").forEach(section => { section.hidden = section.dataset.accountSection !== tab; }); const labels = { overview: "帳戶總覽", profile: "會員資料", address: "收件地址", orders: "我的訂單", points: "紅利點數" }; document.querySelector("[data-account-title]").textContent = labels[tab] || labels.overview; };
    document.querySelectorAll("[data-account-tab], [data-account-tab-link]").forEach(button => button.addEventListener("click", () => switchTab(button.dataset.accountTab || button.dataset.accountTabLink)));
    document.querySelector("[data-account-points-refresh]")?.addEventListener("click", async event => { const button = event.currentTarget; button.disabled = true; try { renderPoints(await api("/api/points")); } catch (error) { renderPoints({ points: 0, transactions: [], pointsError: readableError(error, "紅利點數暫時無法載入。") }); } finally { button.disabled = false; } });
    const accountMenuToggle = document.querySelector(".account-menu-toggle"), accountNav = document.querySelector(".account-nav");
    accountMenuToggle?.addEventListener("click", () => { const isOpen = accountMenuToggle.getAttribute("aria-expanded") === "true"; accountMenuToggle.setAttribute("aria-expanded", String(!isOpen)); accountNav.classList.toggle("is-open", !isOpen); });
    document.querySelectorAll(".account-nav [data-account-tab]").forEach(button => button.addEventListener("click", () => { if (window.matchMedia("(max-width: 760px)").matches) { accountMenuToggle.setAttribute("aria-expanded", "false"); accountNav.classList.remove("is-open"); } }));
    document.querySelectorAll("[data-account-logout]").forEach(button => button.addEventListener("click", async () => { button.disabled = true; try { await api("/api/logout", { method: "POST" }); window.location.assign("/customer/admin/"); } catch (error) { button.disabled = false; showMessage(readableError(error, "登出服務暫時無法使用，請稍後再試。"), true); } })); if (root.dataset.accountRoute === "dashboard") load(true); else api("/api/me").then(() => window.location.assign(returnTo)).catch(error => { if (error.status !== 401) showMessage(readableError(error, "會員服務暫時無法連線，請稍後再試。"), true); });
  })();`;
}

function checkoutPageScript() {
  return `<script src="${PICKUP_DATE_CALENDAR_SCRIPT_URL}"></script><script src="${CHECKOUT_SCRIPT_URL}"></script>`;
}

function ordersPageScript() {
  return '<script src="/assets/orders-page.js"></script>';
}

function contactPageContent() {
  return `<section class="contact-page">
    <div class="contact-page-hero">
      <h1>連絡我們</h1>
      <p>歡迎您提供寶貴的建議，謝謝您!</p>
    </div>
    <div class="contact-page-card">
      <img class="contact-page-wheat" src="/images/icon-wheat.png" alt="" aria-hidden="true">
      <form class="contact-page-form" data-contact-form>
        <div class="contact-page-fields">
          <label><span>您的姓名</span><input name="name" required autocomplete="name"></label>
          <label><span>電子信箱</span><input name="email" type="email" required autocomplete="email"></label>
        </div>
        <label class="contact-page-wide"><span>-請選擇問題類型-</span><select name="subject" required>
          <option value="">-請選擇問題類型-</option>
          <option value="商品相關問題">商品相關問題</option>
          <option value="門市相關問題">門市相關問題</option>
          <option value="訂購與配送">訂購與配送</option>
          <option value="其他">其他</option>
        </select></label>
        <label class="contact-page-wide"><span>留言內容</span><textarea name="message" rows="8" required></textarea></label>
        <p class="contact-page-message" data-contact-message role="status" aria-live="polite"></p>
        <button type="submit">送出留言 <span aria-hidden="true">➜</span></button>
      </form>
    </div>
    <div class="contact-page-slogan">
      <p>麵包/蛋糕/彌月/餐盒/酒會</p>
      <img src="/images/text-slogn.png" alt="帶給你嘴角上揚的幸福">
    </div>
    <script>
    (() => {
      const form = document.querySelector('[data-contact-form]');
      if (!form) return;
      const message = form.querySelector('[data-contact-message]');
      const button = form.querySelector('button[type="submit"]');
      form.addEventListener('submit', async event => {
        event.preventDefault();
        if (!form.reportValidity()) return;
        button.disabled = true;
        message.textContent = '送出中…';
        const value = name => form.elements[name]?.value.trim() || '';
        try {
          const response = await fetch('/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: value('name'), email: value('email'), phone: value('phone'), subject: value('subject'), message: value('message') }) });
          const data = await response.json().catch(() => ({}));
          if (!response.ok) throw new Error(data.error || '送出失敗，請稍後再試。');
          form.reset();
          message.className = 'contact-page-message is-success';
          message.textContent = data.message || '訊息已送出。';
        } catch (error) {
          message.className = 'contact-page-message is-error';
          message.textContent = error.message;
        } finally {
          button.disabled = false;
        }
      });
    })();
    </script>
  </section>`;
}


const TEA_PARTY_SECTIONS = [
  ["SALTY BREAD", "麵包鹹餐(葷)", ["sandwich.jpg", "party-salty-bread-7.jpg", "party-salty-bread-2.jpg", "party-salty-bread-10.jpg", "party-salty-bread-9.jpg", "party-salty-bread-12.jpg", "cheese-3.jpg", "party-salty-bread-3.jpg", "taro-2.jpg", "lemon-lemon-chicken-burger.jpg", "chicken-burger.jpg", "party-salty-bread-8.jpg", "party-salty-bread-5.jpg", "party-sweet-bread-1.jpg", "pork-floss-pastry.png", "parmesan-sausage.png"]],
  ["SWEET BREAD", "麵包甜餐(素)", ["fruit-sandwich.jpg", "party-sweet-bread-5.jpg", "taro-sandwich.jpg", "party-sweet-bread-4.jpg", "italian-mini-bun.jpg", "truffle-milk-bun.png", "custard.jpg", "wine-longan.png", "pine-truffle.jpg", "taro-custard.jpg"]],
  ["DESSERTS AND CAKES", "西點蛋糕(素)", ["party-cake-16.jpg", "party-cake-19.jpg", "party-cake-20.jpg", "party-cake-21.jpg", "party-cake-1.jpg", "party-cake-2.jpg", "party-cake-3.jpg", "party-cake-4.jpg", "party-cake-5.jpg", "party-cake-6.jpg", "party-cake-9.jpg", "party-cake-10.jpg", "party-cake-11.jpg", "party-cake-13.jpg", "party-cake-14.jpg", "taro-daifuku.jpg", "taro-fragrant-puff-puff.jpg", "mixed-mixed-cookies.jpg", "fruit-puff.jpg", "purple-taro-orchid-cake.jpg", "day-layer-cake.jpg", "lemon-grandma.png", "hawaiian.png", "belgian-chocolate.jpg", "cheese-custard.jpg", "palmiers-3.jpg"]],
  ["FRESH FRUITS", "水果(素)", ["party-salty-fruit.jpg"]],
];

function teaPartyContent() {
  const sectionHtml = TEA_PARTY_SECTIONS.map(([eyebrow, title, images]) => '<section class="tea-party-category"><div class="tea-party-category-heading"><p>' + escapeHtml(eyebrow) + '</p><h2>' + escapeHtml(title) + '</h2></div><div class="tea-party-product-grid">' + images.map((image) => '<div class="tea-party-product"><img src="/images/' + escapeAttr(image) + '" alt="' + escapeAttr(title) + '餐點" loading="lazy"></div>').join("") + '</div></section>').join("");
  const content = `<section class="tea-party-page">
    <section class="tea-party-hero">
      <div class="tea-party-hero-copy">
        <img class="tea-party-hero-icon" src="/images/icon-cake2.png" alt="" aria-hidden="true">
        <h1>酒會與茶會點心</h1>
        <p>不管是公司會議或是學校舉辦活動，實惠價格搭配可口精緻茶點，<br>超高CP值，森森是您最佳的選擇!</p>
        <span class="tea-party-hero-rule" aria-hidden="true"></span>
        <div class="tea-party-hero-actions">
          <a class="tea-party-menu-download" href="${TEA_PARTY_MENU_URL}" target="_blank" rel="noreferrer"><span class="tea-party-menu-book" aria-hidden="true"></span><span>茶會菜單下載</span></a>
          <a class="catering-inquiry-link" href="#tea-party-inquiry">茶會詢價</a>
        </div>
      </div>
    </section>
    ${sectionHtml}
    <section class="tea-party-note"><span class="tea-party-note-icon" aria-hidden="true"></span><p>※ <strong>完整菜單請下載最上方檔案連結</strong>，圖片為參考圖，產品請以實物為主。<strong>菜色照片會陸續更新。</strong></p></section>
    ${inquirySection({ id: "tea-party-inquiry", title: "茶會詢價專區", subject: "茶會詢價" })}
    <section class="tea-party-stores"><div class="tea-party-stores-panel">${storeDirectoryMarkup("tea-party")}</div></section>
    ${inquiryScript()}
  </section>`;
  return content
    .replaceAll('tea-party-stores', 'catering-stores')
    .replaceAll('tea-party-store', 'catering-store')
    .replaceAll('tea-party-store-line', 'catering-store-line')
    .replaceAll('tea-party-store-map', 'catering-store-map');
}


function tasteApplyContent() {
  return "<section class=\"taste-apply-page\">\n  <section class=\"taste-apply-hero\">\n    <div class=\"taste-apply-hero-copy\"><h1>彌月試吃申請</h1><p>填完表單後系統會寄信，收到信才算「申請成功」，我們不會電話通知。<br>(如未收到請確認填寫是否正確)</p></div>\n    <div class=\"taste-apply-card\">\n      <img class=\"taste-apply-baby\" src=\"/images/icon-baby.png\" alt=\"\">\n      <form data-taste-apply>\n        <div class=\"taste-apply-field taste-apply-field-wide\"><label><span>*</span> 媽咪姓名<input name=\"name\" required autocomplete=\"name\"></label></div>\n        <div class=\"taste-apply-field taste-apply-field-wide\"><label><span>*</span> 電子信箱<input name=\"email\" type=\"email\" required autocomplete=\"email\"></label></div>\n        <div class=\"taste-apply-field\"><label><span>*</span> 連絡電話<input name=\"phone\" required autocomplete=\"tel\"></label><small>請確認電話是否有填寫正確唷!</small></div>\n        <div class=\"taste-apply-field\"><label>備用電話<input name=\"alternatePhone\" autocomplete=\"tel\"></label></div>\n        <div class=\"taste-apply-field taste-apply-field-wide\"><label>方便聯絡時間<select name=\"contactTime\"><option value=\"\">請選擇時段</option><option>早｜10:00~13:00</option><option>中｜14:00~18:00</option><option>晚｜18:30~20:00</option></select></label></div>\n        <fieldset class=\"taste-apply-choice\"><legend><span>*</span> 寶寶性別</legend><label><input type=\"radio\" name=\"babyGender\" value=\"男生Boy\" required> 男生Boy</label><label><input type=\"radio\" name=\"babyGender\" value=\"女生Girl\"> 女生Girl</label></fieldset>\n        <fieldset class=\"taste-apply-choice\"><legend><span>*</span> 是否已生產</legend><label><input type=\"radio\" name=\"produced\" value=\"是\" required> 是</label><label><input type=\"radio\" name=\"produced\" value=\"否\"> 否</label></fieldset>\n        <div class=\"taste-apply-dependent taste-apply-field-wide\" data-produced=\"yes\"><label><span>*</span> 請輸入寶寶的滿月日期<input name=\"fullMoonDate\" type=\"date\"></label></div>\n        <div class=\"taste-apply-dependent taste-apply-field-wide\" data-produced=\"yes\"><label><span>*</span> 生產醫院<input name=\"birthHospital\"></label></div>\n        <div class=\"taste-apply-dependent taste-apply-field-wide\" data-produced=\"no\"><label><span>*</span> 請輸入您的預產期<input name=\"expectedDate\" type=\"date\"></label></div>\n        <div class=\"taste-apply-dependent taste-apply-field-wide\" data-produced=\"no\"><label><span>*</span> 產檢醫院<input name=\"prenatalHospital\"></label></div>\n        <fieldset class=\"taste-apply-choice taste-apply-field-wide\"><legend><span>*</span> 彌月試吃領取方式</legend><label><input type=\"radio\" name=\"deliveryMethod\" value=\"自取\" required> 自取(16:00~22:00自取)</label><label><input type=\"radio\" name=\"deliveryMethod\" value=\"宅配\"> 宅配</label></fieldset>\n        <div class=\"taste-apply-dependent taste-apply-field-wide\" data-delivery=\"pickup\"><label><span>*</span> 自取門市<select name=\"pickupStore\"><option value=\"\">請選取門市</option><option>澄和店｜高雄市三民區澄和路78號</option><option>新富店｜高雄市鳳山區新富路276號</option><option>博愛店｜高雄市鳳山區博愛路219號</option><option>文龍店｜高雄市鳳山區文龍東路336號</option></select></label></div>\n        <div class=\"taste-apply-dependent taste-apply-field-wide\" data-delivery=\"pickup\"><label><span>*</span> 請選擇自取日期<input name=\"pickupDate\" type=\"date\"></label><small>星期一、星期六、星期日不開放自取；領取時段為 16:00~22:00。</small></div>\n        <div class=\"taste-apply-dependent taste-apply-field-wide\" data-delivery=\"delivery\"><label><span>*</span> 宅配地址<input name=\"deliveryAddress\" autocomplete=\"street-address\"></label><small>宅配費用 160 元，將於配送時收取。</small></div>\n        <div class=\"taste-apply-dependent taste-apply-field-wide\" data-delivery=\"delivery\"><label><span>*</span> 請選擇到貨日期<input name=\"deliveryDate\" type=\"date\"></label><small>星期一、星期六、星期日暫停配送；出貨前會與您電話確認。</small></div>\n        <p class=\"taste-apply-message\" data-taste-apply-message role=\"status\"></p>\n        <button class=\"taste-apply-submit\" type=\"submit\">送出申請 <span aria-hidden=\"true\">➜</span></button>\n      </form>\n    </div>\n  </section>\n  <section class=\"taste-apply-notes\"><div class=\"taste-apply-notes-inner\"><h2>注意事項:</h2><ol>\n    <li><strong>當天申請無法當天領取，截單日為前一天17:00前。</strong></li>\n    <li>只要滿35週(含)以上或已生產的媽媽均可申請。</li>\n    <li>彌月試吃提供品項：5塊切片蛋糕＋一塊波士頓派，一共六塊及一本彌月目錄＆專員名片。</li>\n    <li>填寫完成系統會<strong><u>自動發送信件至您的mail屆時才算申請成功。</u></strong>(如未收到mail請確認填寫是否正確)</li>\n    <li>門市自取免費；宅配寄送費用160元，貨到付款。</li>\n    <li>如欲<strong>取消申請或改期，請於出貨前2日</strong>私訊我們FB粉專或來信告知。</li>\n    <li>預約試吃活動者，同意森森因產品推廣、活動贈獎等目的，運用所提供之基本資料或與活動參與繫。</li>\n  </ol></div></section>\n  <section class=\"taste-apply-slogan\"><p>麵包/蛋糕/彌月/餐盒/酒會</p><small>帶給你嘴角上揚的幸福</small></section>\n</section>\n<script>\n(() => {\n  const form = document.querySelector('[data-taste-apply]');\n  if (!form) return;\n  const message = form.querySelector('[data-taste-apply-message]');\n  const producedGroups = [...form.querySelectorAll('[data-produced]')];\n  const deliveryGroups = [...form.querySelectorAll('[data-delivery]')];\n  const updateRequired = (groups, active) => groups.forEach((group) => {\n    group.hidden = active === undefined || (group.dataset.produced ? group.dataset.produced !== active : group.dataset.delivery !== active);\n    group.querySelectorAll('input, select').forEach((input) => { input.required = !group.hidden; if (group.hidden) input.value = ''; });\n  });\n  const update = () => {\n    const produced = form.querySelector('[name=\"produced\"]:checked')?.value;\n    const delivery = form.querySelector('[name=\"deliveryMethod\"]:checked')?.value;\n    updateRequired(producedGroups, produced === undefined ? undefined : (produced === '是' ? 'yes' : 'no'));\n    updateRequired(deliveryGroups, delivery === undefined ? undefined : (delivery === '自取' ? 'pickup' : 'delivery'));\n  };\n  form.addEventListener('change', update); update();\n  form.addEventListener('submit', async (event) => {\n    event.preventDefault();\n    if (!form.reportValidity()) return;\n    const data = new FormData(form), value = (name) => String(data.get(name) || '').trim();\n    const button = form.querySelector('button[type=\"submit\"]');\n    button.disabled = true; message.className = 'taste-apply-message is-loading'; message.textContent = '送出中，請稍候…';\n    const details = ['備用電話：' + value('alternatePhone'), '方便聯絡時間：' + value('contactTime'), '寶寶性別：' + value('babyGender'), '是否已生產：' + value('produced'), '滿月日期：' + value('fullMoonDate'), '生產醫院：' + value('birthHospital'), '預產期：' + value('expectedDate'), '產檢醫院：' + value('prenatalHospital'), '領取方式：' + value('deliveryMethod'), '自取門市：' + value('pickupStore'), '自取日期：' + value('pickupDate'), '宅配地址：' + value('deliveryAddress'), '到貨日期：' + value('deliveryDate')].filter((item) => !item.endsWith('：')).join('\\n');\n    try {\n      const response = await fetch('/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: value('name'), email: value('email'), phone: value('phone'), subject: '彌月試吃申請', message: details }) });\n      const result = await response.json().catch(() => ({}));\n      if (!response.ok) throw new Error(result.error || '目前無法送出申請，請稍後再試。');\n      form.reset(); update(); message.className = 'taste-apply-message is-success'; message.textContent = '申請已送出，請至信箱確認申請成功通知。';\n    } catch (error) { message.className = 'taste-apply-message is-error'; message.textContent = error.message; }\n    finally { button.disabled = false; }\n  });\n})();\n</script>";
}

const originalTasteApplyContent = tasteApplyContent;
tasteApplyContent = () => originalTasteApplyContent()
  .replace('<small>帶給你嘴角上揚的幸福</small>', '<img class="taste-apply-slogan-image" src="/images/text-slogn-w.png" alt="帶給您嘴角上揚的幸福">');

function faqContent() {
  return "<section class=\"faq-page\">\n  <div class=\"faq-wheat\" aria-hidden=\"true\"><img src=\"/images/icon-wheat.png\" alt=\"\"></div>\n  <div class=\"faq-groups\">\n    <section class=\"faq-group\">\n      <div class=\"faq-group-heading\"><h2>彌月諮詢&amp;試吃服務</h2><span aria-hidden=\"true\"></span></div>\n      <div class=\"faq-list\">\n        <article class=\"faq-item\"><button type=\"button\" aria-expanded=\"false\" aria-controls=\"faq-1-1\"><span class=\"faq-number\">1</span><span class=\"faq-question-title\">門市諮詢、試吃服務</span><span class=\"faq-plus\" aria-hidden=\"true\">＋</span></button><div id=\"faq-1-1\" class=\"faq-answer\" hidden>產前產後均可申請。滿35周(含)以上的媽媽就可以申請囉！可至門市洽詢，或來電索取試吃：07-7966959，也可利用 <a href=\"/%e9%a0%82%e5%ae%b6%e5%bd%8c%e6%9c%88/taste_apply/\">線上申請</a> 唷！(或 <a href=\"https://www.facebook.com/sensenbakery/\" target=\"_blank\" rel=\"noreferrer\">粉專FB</a>)</div></article>\n        <article class=\"faq-item\"><button type=\"button\" aria-expanded=\"false\" aria-controls=\"faq-1-2\"><span class=\"faq-number\">2</span><span class=\"faq-question-title\">禮盒的搭配組合</span><span class=\"faq-plus\" aria-hidden=\"true\">＋</span></button><div id=\"faq-1-2\" class=\"faq-answer\" hidden>彌月禮盒內容物皆可客製任選、搭配。</div></article>\n        <article class=\"faq-item\"><button type=\"button\" aria-expanded=\"false\" aria-controls=\"faq-1-3\"><span class=\"faq-number\">3</span><span class=\"faq-question-title\">訂購及更改</span><span class=\"faq-plus\" aria-hidden=\"true\">＋</span></button><div id=\"faq-1-3\" class=\"faq-answer\" hidden>本公司全程新鮮生產，請於交貨日前七日訂購／確認。若欲追加／更改訂單，請於出貨前2日完成變更手續，逾期恕本公司保有不接受改單之權利。</div></article>\n        <article class=\"faq-item\"><button type=\"button\" aria-expanded=\"false\" aria-controls=\"faq-1-4\"><span class=\"faq-number\">4</span><span class=\"faq-question-title\">訂購優惠</span><span class=\"faq-plus\" aria-hidden=\"true\">＋</span></button><div id=\"faq-1-4\" class=\"faq-answer\" hidden>訂購滿30盒以上享有特價優惠，不再與其他折扣或優惠辦法重覆使用。</div></article>\n        <article class=\"faq-item\"><button type=\"button\" aria-expanded=\"false\" aria-controls=\"faq-1-5\"><span class=\"faq-number\">5</span><span class=\"faq-question-title\">森森保留的變更權利</span><span class=\"faq-plus\" aria-hidden=\"true\">＋</span></button><div id=\"faq-1-5\" class=\"faq-answer\" hidden>森森保留價格、產品組合、禮盒設計等變更之權利，型錄圖片僅供參考，產品以實物為準。</div></article>\n        <article class=\"faq-item\"><button type=\"button\" aria-expanded=\"false\" aria-controls=\"faq-1-6\"><span class=\"faq-number\">6</span><span class=\"faq-question-title\">價格變動</span><span class=\"faq-plus\" aria-hidden=\"true\">＋</span></button><div id=\"faq-1-6\" class=\"faq-answer\" hidden>禮盒組合的定價，依您所選擇之內搭商品價格為準。如遇商品內容、價格及產品組合變動，恕不另行通知。</div></article>\n        <article class=\"faq-item\"><button type=\"button\" aria-expanded=\"false\" aria-controls=\"faq-1-7\"><span class=\"faq-number\">7</span><span class=\"faq-question-title\">宅配服務</span><span class=\"faq-plus\" aria-hidden=\"true\">＋</span></button><div id=\"faq-1-7\" class=\"faq-answer\" hidden>本公司有代客宅配服務，全程低溫冷藏宅配。蛋糕均為特價品，運費需另計。</div></article>\n      </div>\n    </section>\n    <section class=\"faq-group faq-group-pattern\">\n      <div class=\"faq-group-heading\"><h2>配送取貨問題</h2><span aria-hidden=\"true\"></span></div>\n      <div class=\"faq-list\">\n        <article class=\"faq-item\"><button type=\"button\" aria-expanded=\"false\" aria-controls=\"faq-2-1\"><span class=\"faq-number\">1</span><span class=\"faq-question-title\">貨運寄送範圍有含離島嗎?</span><span class=\"faq-plus\" aria-hidden=\"true\">＋</span></button><div id=\"faq-2-1\" class=\"faq-answer\" hidden>森森與統一宅急便(黑貓)配合運送。台灣本島皆可運送，離島地區除東引島以外其他皆可運送。提醒您，如配送外島，易碎及易變形商品須自行承擔破損風險。</div></article>\n        <article class=\"faq-item\"><button type=\"button\" aria-expanded=\"false\" aria-controls=\"faq-2-2\"><span class=\"faq-number\">2</span><span class=\"faq-question-title\">可指定到貨日期嗎？</span><span class=\"faq-plus\" aria-hidden=\"true\">＋</span></button><div id=\"faq-2-2\" class=\"faq-answer\" hidden>若欲指定到貨日期請提早訂購，並於接洽的專員註明到貨日期。若不確定該指定日期是否可如期到貨，請洽詢專人服務：07-7966959。</div></article>\n        <article class=\"faq-item\"><button type=\"button\" aria-expanded=\"false\" aria-controls=\"faq-2-3\"><span class=\"faq-number\">3</span><span class=\"faq-question-title\">是否可指定到貨時段</span><span class=\"faq-plus\" aria-hidden=\"true\">＋</span></button><div id=\"faq-2-3\" class=\"faq-answer\" hidden>我們有三個送貨的時段：9:00、12:00、14:00。</div></article>\n      </div>\n    </section>\n    <section class=\"faq-group\">\n      <div class=\"faq-group-heading\"><h2>商品相關問題</h2><span aria-hidden=\"true\"></span></div>\n      <div class=\"faq-list\">\n        <article class=\"faq-item\"><button type=\"button\" aria-expanded=\"false\" aria-controls=\"faq-3-1\"><span class=\"faq-number\">1</span><span class=\"faq-question-title\">預定蛋糕需要支付全額嗎？</span><span class=\"faq-plus\" aria-hidden=\"true\">＋</span></button><div id=\"faq-3-1\" class=\"faq-answer\" hidden>一般節慶蛋糕不強制全額支付，可接受先支付3成訂金，領取蛋糕當日再結清餘額，發票日期為領取蛋糕當日。<br><br>而活動期間，例如：母親節蛋糕、父親節蛋糕，因檔期折扣因素，提早預購有優惠，需先結清所有款項。</div></article>\n        <article class=\"faq-item\"><button type=\"button\" aria-expanded=\"false\" aria-controls=\"faq-3-2\"><span class=\"faq-number\">2</span><span class=\"faq-question-title\">蛋糕可以離開冷藏多久？可以保存幾天呢？</span><span class=\"faq-plus\" aria-hidden=\"true\">＋</span></button><div id=\"faq-3-2\" class=\"faq-answer\" hidden>建議您蛋糕離開冷藏不要超過半個小時，由於蛋糕都是當日新鮮現做後送至門市，故我們建議您盡量當日食用完畢，口感會比較好。若您未食用完，務必要放置冰箱冷藏，敬請在三日內食用完畢，風味最佳。</div></article>\n      </div>\n    </section>\n  </div>\n</section>\n<script>\n(() => {\n  document.querySelectorAll('.faq-item > button').forEach((button) => {\n    button.addEventListener('click', () => {\n      const answer = document.getElementById(button.getAttribute('aria-controls'));\n      const open = button.getAttribute('aria-expanded') === 'true';\n      button.setAttribute('aria-expanded', String(!open));\n      button.querySelector('.faq-plus').textContent = open ? '＋' : '－';\n      if (answer) answer.hidden = open;\n    });\n  });\n})();\n</script>";
}

const originalFaqContent = faqContent;
faqContent = () => originalFaqContent()
  .replace("彌月諮詢&amp;試吃服務", "彌月諮詢&amp;試<br>吃服務")
  .replace("07-7966959，也可利用", "07-7966959，也<br>可利用")
  .replace("逾期恕本公司", "逾<br>期恕本公司")
  .replace("如配送外島", "如配送<br>外島")
  .replace("請洽詢專人服務", "請洽詢<br>專人服務")
  .replace("發票日期為領取蛋糕當日。", "發票日期為領取蛋糕當<br>日。")
  .replace("盡量當日食用完畢", "盡量當日食用<br>完畢")
  .replace("訂購滿30盒以上享有特價優惠", "30盒以上才享有特價優惠")
  .replace(
    /(<article class="faq-item"><button type="button" aria-expanded="false" aria-controls="faq-1-7">[\s\S]*?<\/article>)(\n      <\/div>\n    <\/section>)/,
    '$1\n        <article class="faq-item"><button type="button" aria-expanded="false" aria-controls="faq-1-8"><span class="faq-number">8</span><span class="faq-question-title">頂家彌月外送規則</span><span class="faq-plus" aria-hidden="true">＋</span></button><div id="faq-1-8" class="faq-answer" hidden>高雄市區以及屏東市滿10000元外送；外縣市依冷藏／常溫及包裹外箱尺寸計算。（目前未提供離島宅配）</div></article>$2'
  );

const STORE_DIRECTORY = [
  { name: "澄和店", address: "三民區澄和路78號", phone: "07-3816662", hours: "10:00-22:00", map: "https://goo.gl/maps/3oxsrUzT22G2" },
  { name: "新富店", address: "鳳山區新富路276號", phone: "07-7675992", hours: "08:00-22:30", map: "https://goo.gl/maps/JptBgTTquh92" },
  { name: "博愛店", address: "三民區博愛路219號", phone: "07-7993070", hours: "07:30-22:30", map: "https://goo.gl/maps/Wea9v9dtqCs" },
  { name: "文龍店", address: "鳳山區文龍東路336號", phone: "07-7335812", hours: "12:30-21:30", map: "https://goo.gl/maps/NpDLVEYQHAk" },
];

function storeDirectoryMarkup(prefix = "catering") {
  const field = (label, value) => `<span class="${prefix}-store-field"><b>${label}</b><span>${escapeHtml(value)}</span></span>`;
  return STORE_DIRECTORY.map((store) => `<a class="${prefix}-store" href="${escapeAttr(store.map)}" target="_blank" rel="noreferrer"><span class="${prefix}-store-line" aria-hidden="true"></span><strong>${escapeHtml(store.name)}</strong>${field("地址", store.address)}${field("電話", store.phone)}${field("營業時間", store.hours)}<span class="${prefix}-store-map" aria-hidden="true">Google map <span>→</span></span></a>`).join("");
}

function storeInfoContent() {
  const stores = [
    { name: "澄和店", image: "store-1.jpg", address: "高雄市三民區澄和路78號", hours: "10:00-22:00", phone: "07-3816662", map: "https://goo.gl/maps/WQFSnvZ8iP22" },
    { name: "新富店", image: "store-2.jpg", address: "高雄市鳳山區新富路276號", hours: "08:00-22:30", phone: "07-7675992", map: "https://goo.gl/maps/EZFqqQPeh6z" },
    { name: "博愛店", image: "store-3.jpg", address: "高雄市鳳山區博愛路219號", hours: "07:30-22:30", phone: "07-7993070", map: "https://goo.gl/maps/rYLh32wnRdm" },
    { name: "文龍店", image: "store-4.jpg", address: "高雄市鳳山區文龍東路336號", hours: "12:30-21:30", phone: "07-7335812", map: "https://goo.gl/maps/5hoEqTmHsuF2" }
  ];

  const cards = stores.map((store) => '<article class="store-info-card">' +
    '<img class="store-info-card-image" src="/images/' + escapeAttr(store.image) + '" alt="' + escapeAttr(store.name) + '門市" loading="lazy">' +
    '<div class="store-info-card-body">' +
      '<h2>' + escapeHtml(store.name) + '</h2>' +
      '<p class="store-info-meta"><strong>地址：</strong>' + escapeHtml(store.address) + '</p>' +
      '<p class="store-info-meta"><strong>電話：</strong>' + escapeHtml(store.phone) + '</p>' +
      '<p class="store-info-meta"><strong>營業時間：</strong>' + escapeHtml(store.hours) + '</p>' +
      '<a class="store-info-map" href="' + escapeAttr(store.map) + '" target="_blank" rel="noreferrer">Google map</a>' +
    '</div></article>').join("");

  return '<section class="store-info-page">' +
    '<section class="store-info-stores"><div class="store-info-grid">' + cards + '</div></section>' +
  '</section>';
}
function storefrontProductPathMap({ includeTopHouseProducts = false } = {}) {
  const map = { ...STOREFRONT_PRODUCT_ID_PATHS };
  AUTOMATIC_PRODUCT_DETAIL_RECORDS.forEach((record) => {
    if (!map[record.id]) map[record.id] = record.path;
  });
  DYNAMIC_PRODUCT_DETAIL_RECORDS.forEach((record) => {
    if (!map[record.id]) map[record.id] = record.path;
  });
  const normalize = value => String(value || "").replace(/<br\s*\/?\s*>/gi, "").replace(/\s+/g, "").replace(/[（(]季節限定[）)]/g, "（季節限定）");
  CAKE_SECTIONS.forEach(section => [...section.products, ...(section.loadMoreProducts || [])].forEach(([title, likes, image, href]) => { map[normalize(title)] = href; }));
  SOUVENIR_PRODUCTS.forEach(([title, href]) => { map[normalize(title)] = href; });
  if (includeTopHouseProducts) TOP_HOUSE_PRODUCT_RECORDS.forEach(([title, image, price, id]) => {
    map[id] = topHouseProductPath(id);
    map[normalize(title)] = topHouseProductPath(id);
  });
  return map;
}

function syncAutomaticProductDetailSnapshots() {
  // D1 supplies product content, while Vercel still needs a static route shell.
  for (const record of DYNAMIC_PRODUCT_DETAIL_RECORDS) {
    const filePath = htmlFileForLocalPath(record.path);
    if (fs.existsSync(filePath)) continue;
    ensureDir(filePath);
    const kind = record.kind === "souvenir" ? "souvenir" : "cake";
    const content = normalizeHeadingStructure(productDetailShell({ localPath: record.path, kind }), record.path);
    fs.writeFileSync(filePath, layout({
      title: `${record.title} – 森森點心坊`,
      pathLabel: record.path,
      content,
      isSouvenirProduct: kind === "souvenir",
      isCakeProduct: kind === "cake",
      hasBrandedHero: true,
    }));
  }
}

function syncProductDetailTemplate() {
  const filePath = htmlFileForLocalPath("/product-item/_template");
  ensureDir(filePath);
  const content = normalizeHeadingStructure(productDetailShell({ localPath: "/product-item/_template", kind: "cake" }), "/product-item/_template");
  fs.writeFileSync(filePath, layout({
    title: "商品 – 森森點心坊",
    pathLabel: "/product-item/_template",
    content,
    isCakeProduct: true,
    hasBrandedHero: true,
  }));
}

function readStaticCatalogProducts() {
  // Catalog cards are rendered from D1 by storefront-products.js.
  return [];
}

function teaPartyMenuGallery() {
  return `<section class="tea-party-menu-gallery" aria-labelledby="tea-party-menu-gallery-title"><div class="tea-party-menu-gallery-heading"><p>TEA PARTY BOX MENU</p><h2 id="tea-party-menu-gallery-title">點心餐盒一覽表</h2><span>2026 年 5 月起</span></div><div class="tea-party-menu-gallery-grid"><figure class="tea-party-menu-card"><a href="/tea-party-menu-bread.jpg" target="_blank" rel="noreferrer"><img src="/tea-party-menu-bread.jpg" alt="點心餐盒一覽表：麵包類" loading="lazy"></a><figcaption>麵包類</figcaption></figure><figure class="tea-party-menu-card"><a href="/tea-party-menu-desserts-drinks.jpg" target="_blank" rel="noreferrer"><img src="/tea-party-menu-desserts-drinks.jpg" alt="點心餐盒一覽表：西點類與飲料類" loading="lazy"></a><figcaption>西點類與飲料類</figcaption></figure></div></section>`;
}

function teaPartyRecommendationGallery() {
  const cards = TEA_PARTY_RECOMMENDATION_CARDS.map(([image, title]) => `<figure class="tea-party-recommendation-card"><a href="/${escapeAttr(image)}" target="_blank" rel="noreferrer"><img src="/${escapeAttr(image)}" alt="${escapeAttr(title)}內容與搭配" loading="lazy"></a><figcaption>${escapeHtml(title)}</figcaption></figure>`).join("");
  return `<section class="tea-party-recommendation-gallery" aria-labelledby="tea-party-recommendation-title"><div class="tea-party-recommendation-heading"><p>RECOMMENDED PAIRINGS</p><h2 id="tea-party-recommendation-title">推薦搭配</h2><span>依照預算選擇適合聚會與活動的餐盒組合</span></div><div class="tea-party-recommendation-grid">${cards}</div></section>`;
}

function teaPartyOrderInfo() {
  return `<section class="tea-party-order-info" aria-labelledby="tea-party-order-info-title">${teaPartyOrderCopy()}</section>`;
}

function teaPartyOrderCopy() {
  const stores = [
    ["澄和店", "三民區澄和路 78號", "07-3816662"],
    ["新富店", "鳳山區新富路276號", "07-7675992"],
    ["博愛店", "鳳山區博愛路219號", "07-7993070"],
    ["文龍店", "鳳山區文龍東路336號", "07-7335812"],
  ];
  const storeRows = stores.map(([name, address, phone]) => `<li><strong>${escapeHtml(name)}</strong><span>${escapeHtml(address)}</span><a href="tel:${escapeAttr(phone)}">${escapeHtml(phone)}</a></li>`).join("");
  return `<div class="tea-party-order-copy"><p>我們準備了許多客製化小麵包，提供大家選擇：</p><p>餐盒為客製化需求，最低量需30盒以上，可協助外送。</p><p class="tea-party-delivery-note"><span aria-hidden="true">📍</span>外送範圍為高雄市區。</p><p>歡迎洽詢門市訂購</p></div><div class="tea-party-store-info"><p class="tea-party-info-eyebrow">STORE INFORMATION</p><h2 id="tea-party-order-info-title">門市資訊</h2><ul>${storeRows}</ul></div>`;
}

function teaPartyArticleMarkup() {
  return `<section class="latest-news-article-page tea-party-article-page" aria-labelledby="tea-party-article-title">
    <img class="latest-news-article-icon" src="/images/icon-wheat.png" alt="" aria-hidden="true">
    <a class="latest-news-article-back" href="/%e7%94%a2%e5%93%81%e4%bb%8b%e7%b4%b9/">← 返回線上商城</a>
    <div class="latest-news-article-shell is-free-layout tea-party-article-shell">
      <section class="latest-news-layout-block is-header">
        <h1 id="tea-party-article-title" class="latest-news-layout-title">餐盒MENU</h1>
      </section>
      <section class="latest-news-layout-block is-media">
        <div class="latest-news-layout-gallery">
          <a class="latest-news-layout-link" href="/tea-party-menu-bread.jpg" target="_blank" rel="noreferrer"><img class="latest-news-layout-image" src="/tea-party-menu-bread.jpg" alt="點心餐盒一覽表：麵包類" loading="lazy"></a>
          <a class="latest-news-layout-link" href="/tea-party-menu-desserts-drinks.jpg" target="_blank" rel="noreferrer"><img class="latest-news-layout-image" src="/tea-party-menu-desserts-drinks.jpg" alt="點心餐盒一覽表：西點類與飲料類" loading="lazy"></a>
        </div>
      </section>
      <section class="latest-news-layout-block is-copy tea-party-article-copy">
        ${teaPartyOrderCopy()}
      </section>
    </div>
    ${teaPartyRecommendationGallery()}
  </section>`;
}

function syncTeaPartyMenuAssets() {
  for (const [sourceName, outputName] of [...TEA_PARTY_MENU_ASSETS, ...TEA_PARTY_RECOMMENDATION_ASSETS]) {
    const source = path.join(ROOT, sourceName);
    if (fs.existsSync(source)) fs.copyFileSync(source, path.join(OUT_DIR, outputName));
  }
}

function staticCatalogTitle(value) {
  return String(value || "").replace(/<br\s*\/?\s*>/gi, "").replace(/\s+/g, "").replace(/[（(]季節限定[）)]/g, "（季節限定）");
}

function staticCatalogProductPath(product) {
  const map = storefrontProductPathMap();
  return map[product.id] || map[staticCatalogTitle(product.title)] || String(product.url || "").replace(/\/$/, "") || `/product-item/${encodeURIComponent(product.id)}`;
}

function staticCatalogProductDate(product) {
  const value = product.createdAt || product.updatedAt || product.publishedAt || product.releaseDate;
  const timestamp = value ? new Date(value).getTime() : 0;
  return Number.isFinite(timestamp) ? timestamp : 0;
}

function sortStaticCatalogProducts(products, mode = "newest") {
  return products
    .map((product, index) => ({ product, index }))
    .sort((a, b) => {
      const dateA = staticCatalogProductDate(a.product);
      const dateB = staticCatalogProductDate(b.product);
      const priceA = Number(a.product.priceValue || 0);
      const priceB = Number(b.product.priceValue || 0);
      if (mode === "oldest") return dateA - dateB || a.index - b.index;
      if (mode === "price-desc") return priceB - priceA || dateB - dateA || a.index - b.index;
      if (mode === "price-asc") return priceA - priceB || dateB - dateA || a.index - b.index;
      return dateB - dateA || a.index - b.index;
    })
    .map(({ product }) => product);
}

function staticCatalogCard(product) {
  const title = String(product.title || "商品");
  const href = staticCatalogProductPath(product);
  const image = String(product.img || "/images/icon-cake.png").replace(/^\/assets\/images\//i, "/images/");
  const isSouvenir = product.cat === "伴手禮";
  const cardClass = isSouvenir ? "souvenir-card cake-product-card" : "cake-product-card";
  const linkClass = isSouvenir ? "souvenir-card-link" : "cake-product-card-link";
  const priceClass = isSouvenir ? "souvenir-card-price" : "cake-product-price";
  return `<article class="${cardClass}"><a class="${linkClass}" href="${escapeAttr(href)}"><span class="cake-product-image"><img src="${escapeAttr(image)}" alt="${escapeAttr(title)}" loading="lazy"></span><div class="${isSouvenir ? "souvenir-card-meta" : "cake-product-meta"}"><span class="${isSouvenir ? "souvenir-card-title" : "cake-product-title"}">${escapeHtml(title)}</span><span class="${priceClass}">${escapeHtml(formatProductPrice(product.priceValue))}</span></div></a></article>`;
}

function staticCatalogSection(title, products, className = "cake-category", hideHeadingText = false) {
  if (!products.length) return "";
  const icon = title === "伴手禮" ? "/images/icon-cupcake.png" : title === "長條蛋糕" ? "/images/icon-cake2.png" : "/images/icon-cake.png";
  const eyebrow = title === "伴手禮" ? "SOUVENIR" : title === "長條蛋糕" ? "LONG CAKE" : title;
  const headingText = hideHeadingText ? "" : `<p>${escapeHtml(eyebrow)}</p><h2>${escapeHtml(title)}</h2>`;
  return `<section class="${className}"><div class="cake-category-heading"><img class="cake-section-icon" src="${icon}" alt="" aria-hidden="true">${headingText}</div><div class="cake-product-grid">${products.map(staticCatalogCard).join("")}</div></section>`;
}

function staticCatalogMarkup(view) {
  const products = sortStaticCatalogProducts(
    readStaticCatalogProducts().filter((product) => !String(product.cat).startsWith("頂家彌月")),
    "newest",
  );
  if (view === "long-cakes") return staticCatalogSection("長條蛋糕", products.filter((product) => ["長條蛋糕", "長條蛋糕(冷凍)"].includes(product.cat)), "cake-category", true);
  if (view === "souvenir") return staticCatalogSection("伴手禮", products.filter((product) => product.cat === "伴手禮"), "souvenir-products");
  if (view === "tea-party") return "";
  if (view === "cakes") {
    return ["生日蛋糕", "造型蛋糕", "冰淇淋蛋糕"].map((category) => staticCatalogSection(category, products.filter((product) => product.cat === category))).join("");
  }
  const overview = ["生日蛋糕", "伴手禮", "長條蛋糕", "點心餐盒", "歐式麵包(冷凍)"].map((category) => staticCatalogSection(category, products.filter((product) => product.cat === category), "product-intro-section")).join("");
  return overview || `<p class="storefront-catalog-empty">目前沒有已上架的商品。</p>`;
}

function storefrontCategoryNavigation() {
  const links = [
    ["伴手禮", "/%e7%94%a2%e5%93%81%e4%bb%8b%e7%b4%b9/%e4%bc%b4%e6%89%8b%e7%a6%ae/", ""],
    ["長條蛋糕", `${encodeURI(ONLINE_LONG_CAKE_PATH)}/`, ""],
    ["點心餐盒", `${encodeURI(ONLINE_TEA_PARTY_PATH)}/`, "is-featured"],
    ["歐式麵包(冷凍)", `${encodeURI(FROZEN_BREAD_PATH)}/`, ""],
  ];
  return `<nav class="storefront-category-nav" aria-label="商城分類"><span class="storefront-category-nav-label">商城分類</span><div class="storefront-category-nav-list">${links.map(([title, href, className]) => `<a class="${className}" href="${escapeAttr(href)}">${escapeHtml(title)}</a>`).join("")}</div></nav>`;
}

function storefrontCatalogContent(view) {
  const classes = view === "cakes" || view === "long-cakes" ? "cake-page storefront-catalog-page" : view === "souvenir" ? "souvenir-page storefront-catalog-page" : "product-intro-page storefront-catalog-page";
  const dm = view === "cakes" ? `<section class="cake-dm" id="cake-dm"><a href="https://drive.google.com/file/d/1QW07oLnBIAq4wa2NuMnL7oZZvS-uu0je/view" class="cake-dm-link" target="_blank" rel="noreferrer">生日蛋糕DM下載 <span aria-hidden="true">→</span></a><a class="cake-dm-icon" href="https://drive.google.com/file/d/1QW07oLnBIAq4wa2NuMnL7oZZvS-uu0je/view" target="_blank" rel="noreferrer" aria-label="開啟生日蛋糕 DM"><span class="cake-dm-book" aria-hidden="true"></span></a><p>森森不定期推出各式新品蛋糕，歡迎關注我們的FB。</p></section>` : "";
  const sortId = `storefront-sort-${view}`;
  const sortBar = `<div class="storefront-sort-bar" data-storefront-sort-bar><label for="${sortId}">商品排序</label><select id="${sortId}" data-storefront-sort aria-label="商品排序"><option value="newest" selected>上架時間: 由新到舊</option><option value="oldest">上架時間: 由舊到新</option><option value="price-desc">價格: 由高至低</option><option value="price-asc">價格: 由低至高</option></select></div>`;
  const teaPartyArticle = view === "tea-party" ? teaPartyArticleMarkup() : "";
  const menuGallery = view === "tea-party" ? teaPartyMenuGallery() : "";
  const orderInfo = view === "tea-party" ? teaPartyOrderInfo() : "";
  const categoryNavigation = view === "overview" ? storefrontCategoryNavigation() : "";
  const catalogLead = teaPartyArticle || `${orderInfo}${menuGallery}${categoryNavigation}`;
  const catalogControls = view === "tea-party" ? "" : sortBar;
  return `<section class="${classes}" data-storefront-catalog data-storefront-static="true" data-storefront-view="${escapeAttr(view)}" data-product-paths="${escapeAttr(JSON.stringify(storefrontProductPathMap()))}">${catalogLead}${catalogControls}<p class="storefront-catalog-status" data-storefront-catalog-status hidden>商品資料載入中…</p><div data-storefront-catalog-content>${staticCatalogMarkup(view)}</div>${dm}</section><script src="${STOREFRONT_PRODUCTS_SCRIPT_URL}"></script>`;
}

function cakeRelatedProducts(currentPath) {
  const preferred = [
    ["cake-2024-15.png", "2024-03-21", "OREO", "/product-item/oreo冰淇淋蛋糕-1878"],
    ["cake-2024-14.png", "2024-03-21", "黃色小鴨", "/product-item/黃色小鴨-1876"],
    ["cake-2024-11.png", "2024-03-21", "綠寶石萊思克(季節限定)", "/product-item/綠寶石萊思克季節限定-1870"],
    ["cake-2024-10.png", "2024-03-21", "草莓萊思克(季節限定)", "/product-item/草莓萊思克季節限定-1868"],
    ["dsc03882.png", "2020-03-09", "蜘蛛人", "/product-item/蜘蛛人-1157"],
    ["cake-2020-9.png", "2019-01-07", "北極熊", "/product-item/北極熊"],
  ];
  const allProducts = CAKE_PRODUCT_RECORDS.map((product) => [product.image, "2024-03-21", product.title, product.path]);
  const seen = new Set();
  return [...preferred, ...allProducts].filter(([, , , href]) => {
    const path = localPathFromUrl(new URL(href, SOURCE_ORIGIN).href);
    if (path === currentPath || seen.has(path)) return false;
    seen.add(path);
    return true;
  });
}

function cakeRelatedCarousel(currentPath, headingId) {
  const relatedCards = cakeRelatedProducts(currentPath).map(([image, date, title, href]) => `<article class="emerald-related-card"><a href="${escapeAttr(href)}"><img src="/images/${escapeAttr(image)}" alt="${escapeAttr(title)}" loading="lazy"><span>${escapeHtml(date)}</span><h3>${escapeHtml(title)}</h3><b aria-hidden="true">▪▪&nbsp; 更多</b></a></article>`).join("");
  return `<section class="emerald-related" aria-labelledby="${escapeAttr(headingId)}"><h2 id="${escapeAttr(headingId)}">相關</h2><div class="emerald-related-carousel" data-related-carousel><button class="emerald-related-control emerald-related-control-previous" type="button" data-related-previous aria-label="相關商品向左滑動">‹</button><div class="emerald-related-grid" data-related-track>${relatedCards}</div><button class="emerald-related-control emerald-related-control-next" type="button" data-related-next aria-label="相關商品向右滑動">›</button></div></section>
    <script>
    (() => {
      document.querySelectorAll('[data-related-carousel]').forEach((carousel) => {
        const track = carousel.querySelector('[data-related-track]');
        const move = (direction) => track.scrollBy({ left: direction * Math.max(track.clientWidth * .82, 280), behavior: 'smooth' });
        carousel.querySelector('[data-related-previous]').addEventListener('click', () => move(-1));
        carousel.querySelector('[data-related-next]').addEventListener('click', () => move(1));
      });
    })();
    </script>`;
}

const SOUVENIR_PRODUCT_DATES = new Map([
  ["/product-item/豆塔禮盒", "2024-10-18"],
  ["/product-item/森森肉鬆餅", "2022-06-20"],
  ["/product-item/法式蝴蝶酥-1657", "2022-06-20"],
  ["/product-item/鈕扣牛軋餅", "2022-06-20"],
  ["/product-item/太陽餅禮盒", "2018-11-19"],
  ["/product-item/手工蛋捲", "2018-11-19"],
  ["/product-item/鈕扣餅乾", "2018-11-19"],
  ["/product-item/鳳梨酥禮盒", "2018-11-19"],
  ["/product-item/土鳳梨酥禮盒", "2018-11-19"],
  ["/product-item/日式大福禮盒", "2018-11-19"],
]);

function souvenirRelatedCarousel(currentPath, headingId) {
  const relatedCards = SOUVENIR_PRODUCTS
    .filter(([, href]) => href !== currentPath)
    .map(([title, href, image]) => `<article class="emerald-related-card"><a href="${escapeAttr(href)}"><img src="/images/${escapeAttr(image)}" alt="${escapeAttr(title)}" loading="lazy"><span>${escapeHtml(SOUVENIR_PRODUCT_DATES.get(href) || "")}</span><h3>${escapeHtml(title)}</h3><b aria-hidden="true">▪▪&nbsp; 更多</b></a></article>`)
    .join("");
  return `<section class="emerald-related souvenir-related" aria-labelledby="${escapeAttr(headingId)}"><h2 id="${escapeAttr(headingId)}">相關</h2><div class="emerald-related-carousel" data-related-carousel><button class="emerald-related-control emerald-related-control-previous" type="button" data-related-previous aria-label="相關商品向左滑動">‹</button><div class="emerald-related-grid" data-related-track>${relatedCards}</div><button class="emerald-related-control emerald-related-control-next" type="button" data-related-next aria-label="相關商品向右滑動">›</button></div></section>
    <script>
    (() => {
      document.querySelectorAll('[data-related-carousel]').forEach((carousel) => {
        const track = carousel.querySelector('[data-related-track]');
        const move = (direction) => track.scrollBy({ left: direction * Math.max(track.clientWidth * .82, 280), behavior: 'smooth' });
        carousel.querySelector('[data-related-previous]').addEventListener('click', () => move(-1));
        carousel.querySelector('[data-related-next]').addEventListener('click', () => move(1));
      });
    })();
    </script>`;
}

function souvenirProductContent(page) {
  const localPath = localPathFromUrl(page.url);
  return productDetailShell({ localPath, kind: "souvenir" });
  const product = SOUVENIR_PRODUCT_DATA.get(localPath) || {};
  const markdown = String(markdownFromPage(page) || "").replace(/\r/g, "");
  const lines = markdown.split("\n").map((line) => line.trim());
  const cleanText = (value) => String(value || "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[*_`]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const headings = lines
    .map((line, index) => ({ line, index }))
    .filter(({ line }) => /^#{2,6}\s+/.test(line))
    .map(({ line, index }) => ({ title: cleanText(line.replace(/^#{2,6}\s+/, "")), index }))
    .filter(({ title }) => title);
  const productTitle = headings[1]?.title || headings[0]?.title || product.title || titleFromPage(page);
  const productMarkdown = markdown.split(/\nShare\b/i)[0];
  const imageFiles = [...productMarkdown.matchAll(/!\[([^\]]*)\]\(([^)]+)\)/g)]
    .map(([, alt, source]) => ({ alt: cleanText(alt), source, file: localImageFile(source) }))
    .filter(({ alt, source, file }) => file
      && !/^icon-/.test(file)
      && !/parallax|background/i.test(alt)
      && !/headtitle-bg/i.test(`${source} ${file}`));
  const gallery = imageFiles.length
    ? imageFiles
    : [{ alt: productTitle, file: product.image || "photo-2.jpg" }];
  const separator = (line) => /^\*\s+\*\s+\*$/.test(line);
  const fieldLabels = ["口味", "規格", "蛋糕吋數", "保存方式", "其他"];
  const fieldLines = (label) => {
    const start = lines.findIndex((line) => line === label);
    if (start < 0) return [];
    const result = [];
    for (const line of lines.slice(start + 1)) {
      if (separator(line) || fieldLabels.includes(line)) break;
      if (line && !/^!\[[^\]]*\]\([^)]*\)$/.test(line)) result.push(line);
    }
    return result;
  };
  const descriptionStart = headings[1]?.index ?? headings[0]?.index ?? 0;
  const descriptionEnd = lines.slice(descriptionStart + 1).findIndex((line) => separator(line));
  const descriptionLines = lines.slice(descriptionStart + 1, descriptionEnd < 0 ? lines.length : descriptionStart + 1 + descriptionEnd)
    .filter((line) => line && !/^!\[[^\]]*\]\([^)]*\)$/.test(line) && !fieldLabels.includes(line) && !/^\[[^\]]+\]\([^)]*\)$/.test(line));
  const description = descriptionLines.map(cleanText).filter(Boolean).map(escapeHtml).join("<br>");
  const fields = fieldLabels
    .map((label) => ({ label, value: fieldLines(label).map(cleanText).filter(Boolean).map(escapeHtml).join("<br>") }))
    .filter(({ value }) => value);
  const badgeSource = markdown.match(/!\[[^\]]*\]\(([^)]*icon-(?:vlml|milk-vega|vega)[^)]*)\)/i)?.[1] || "";
  const badgeImage = localImageFile(badgeSource) || "icon-vlml.png";
  const likes = markdown.match(/\bShare\s*\n+\s*\[([0-9]+)/i)?.[1] || product.likes || "0";
  const galleryHtml = gallery.map(({ alt, file }) => `<img src="/images/${escapeAttr(file)}" alt="${escapeAttr(alt || productTitle)}" loading="lazy">`).join("");
  const specsHtml = fields.map(({ label, value }) => `<div><dt>${escapeHtml(label)}</dt><dd>${value}</dd></div>`).join("");
  return `<section class="emerald-product-page bean-tart-product-page souvenir-product-page">
    <section class="emerald-product-feature bean-tart-feature" aria-labelledby="souvenir-product-title">
      <div class="bean-tart-gallery">${galleryHtml}</div>
      <div class="emerald-product-copy bean-tart-copy">
        <h2 id="souvenir-product-title">${escapeHtml(productTitle)}</h2>
        <div class="bean-tart-intro">${description ? `<p>${description}</p>` : ""}</div>
        ${specsHtml ? `<hr><dl class="bean-tart-specs">${specsHtml}</dl>` : ""}
        <div class="bean-tart-badge"><img src="/images/${escapeAttr(badgeImage)}" alt="奶蛋素"></div>
      </div>
    </section>
    <div class="emerald-share"><div><span>Share</span><b aria-hidden="true">f</b><b aria-hidden="true">𝕏</b><b aria-hidden="true">in</b><b aria-hidden="true">p</b></div><div class="emerald-likes" aria-label="${escapeAttr(likes)} 個喜歡">♡ <span>${escapeHtml(likes)}</span></div></div>
    ${souvenirRelatedCarousel(localPath, "souvenir-related-title")}
  </section>`;
}

function emeraldLyskContent() {
  return productDetailShell({ localPath: EMERALD_LYSK_PATH, kind: "emerald" });
  return `<section class="emerald-product-page">
    <section class="emerald-product-feature" aria-labelledby="emerald-product-title">
      <figure class="emerald-product-image"><img src="/images/cake-2024-11.png" alt="綠寶石萊思克(季節限定)"></figure>
      <div class="emerald-product-copy">
        <h2 id="emerald-product-title">綠寶石萊思克(季節限定)</h2>
        <div class="emerald-product-description"><span>產品說明</span><p>香草蛋糕│法國萊思克乳霜、雙層當季新鮮綠葡萄</p></div>
        <p class="emerald-product-emphasis">※歐盟AOP認證，純粹乳香及果香交織成法式的質感享受</p>
        <dl class="emerald-product-specs">
          <div><dt>商品尺寸</dt><dd>6吋、8吋</dd></div>
          <div><dt>保存方式</dt><dd>需冷藏。離開冷藏，請於1小時內食用完畢</dd></div>
          <div><dt>其他</dt><dd>無添加防腐劑等食品添加物，天然食品效期較短，請於賞味期限內儘早食用完畢。</dd></div>
        </dl>
        <p class="emerald-product-note">※蛋糕造型或裝飾水果若有變更，請以門市販售為準</p>
        <div class="emerald-product-badge"><img src="/images/icon-vlml.png" alt="奶蛋素"></div>
      </div>
    </section>
    <div class="emerald-share"><div><span>Share</span><b aria-hidden="true">f</b><b aria-hidden="true">𝕏</b><b aria-hidden="true">in</b><b aria-hidden="true">p</b></div><div class="emerald-likes" aria-label="10 個喜歡">♡ <span>10</span></div></div>
    ${cakeRelatedCarousel(EMERALD_LYSK_PATH, "emerald-related-title")}
  </section>`;
}

function birthdayCakeProductContent(page) {
  const localPath = localPathFromUrl(page.url);
  return productDetailShell({ localPath, kind: "cake" });
  const product = CAKE_PRODUCT_DATA.get(localPath) || {};
  const markdown = String(markdownFromPage(page) || "").replace(/\r/g, "");
  const lines = markdown.split("\n").map((line) => line.trim());
  const labels = ["產品說明", "蛋糕吋數", "保存方式", "其他"];
  const fieldLines = (label) => {
    const start = lines.findIndex((line) => line === label);
    if (start < 0) return [];
    const result = [];
    for (const line of lines.slice(start + 1)) {
      if (line === "* * *" || labels.includes(line)) break;
      if (line && !/^!?\[[^\]]*\]\([^)]*\)$/.test(line)) result.push(line);
    }
    return result;
  };
  const cleanText = (value) => String(value || "")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[*_`]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const asHtml = (values) => values.map(cleanText).filter(Boolean).map(escapeHtml).join("<br>");
  const descriptionLines = fieldLines("產品說明");
  const emphasis = descriptionLines.find((line) => /AOP/i.test(line));
  const description = asHtml(descriptionLines.filter((line) => line !== emphasis));
  const size = asHtml(fieldLines("蛋糕吋數"));
  const storage = asHtml(fieldLines("保存方式"));
  const otherLines = fieldLines("其他");
  const noteIndex = otherLines.findIndex((line) => cleanText(line).startsWith("※蛋糕造型"));
  const note = noteIndex >= 0 ? cleanText(otherLines[noteIndex]) : "※蛋糕造型或裝飾水果若有變更，請以門市販售為準";
  const other = asHtml(noteIndex >= 0 ? otherLines.slice(0, noteIndex) : otherLines);
  const headings = lines
    .filter((line) => /^#{2,6}\s+/.test(line))
    .map((line) => cleanText(line.replace(/^#{2,6}\s+/, "")))
    .filter(Boolean);
  const productTitle = headings[1] || headings[0] || product.title || titleFromPage(page);
  const iconSource = markdown.match(/!\[[^\]]*\]\(([^)]*icon-(?:vlml|foraging)[^)]*)\)/i)?.[1] || "";
  const badgeImage = localImageFile(iconSource) || "icon-vlml.png";
  const likes = markdown.match(/\bShare\s*\n+\s*\[([0-9]+)/i)?.[1] || product.likes || "0";
  return `<section class="emerald-product-page cake-product-page">
    <section class="emerald-product-feature" aria-labelledby="cake-product-title">
      <figure class="emerald-product-image"><img src="/images/${escapeAttr(product.image || "cake-2024-11.png")}" alt="${escapeAttr(productTitle)}"></figure>
      <div class="emerald-product-copy">
        <h2 id="cake-product-title">${escapeHtml(productTitle)}</h2>
        <div class="emerald-product-description"><span>產品說明</span><p>${description || "生日蛋糕"}</p></div>
        ${emphasis ? `<p class="emerald-product-emphasis">${escapeHtml(cleanText(emphasis))}</p>` : ""}
        <dl class="emerald-product-specs">
          <div><dt>商品尺寸</dt><dd>${size || "—"}</dd></div>
          <div><dt>保存方式</dt><dd>${storage || "需冷藏。離開冷藏，請於1小時內食用完畢"}</dd></div>
          <div><dt>其他</dt><dd>${other || "無添加防腐劑等食品添加物，天然食品效期較短，請於賞味期限內儘早食用完畢。"}</dd></div>
        </dl>
        <p class="emerald-product-note">${escapeHtml(note)}</p>
        <div class="emerald-product-badge"><img src="/images/${escapeAttr(badgeImage)}" alt="蛋奶素"></div>
      </div>
    </section>
    <div class="emerald-share"><div><span>Share</span><b aria-hidden="true">f</b><b aria-hidden="true">𝕏</b><b aria-hidden="true">in</b><b aria-hidden="true">p</b></div><div class="emerald-likes" aria-label="${escapeAttr(likes)} 個喜歡">♡ <span>${escapeHtml(likes)}</span></div></div>
    ${cakeRelatedCarousel(localPath, "cake-related-title")}
  </section>`;
}

function beanTartProductContent() {
  return productDetailShell({ localPath: BEAN_TART_PATH, kind: "souvenir" });
  return `<section class="emerald-product-page bean-tart-product-page">
    <section class="emerald-product-feature bean-tart-feature" aria-labelledby="bean-tart-title">
      <div class="bean-tart-gallery">
        <img src="/images/photo-2.jpg" alt="豆塔禮盒豆塔" loading="lazy">
        <img src="/images/photo-3-4.jpg" alt="豆塔禮盒包裝" loading="lazy">
        <img src="/images/photo-4-3.jpg" alt="豆塔禮盒內容物" loading="lazy">
      </div>
      <div class="emerald-product-copy bean-tart-copy">
        <h2 id="bean-tart-title">豆塔禮盒</h2>
        <div class="bean-tart-intro"><p>不同手法的餅皮呈現帶出奶油與食材間的平衡。</p><p>夏威夷豆和果乾拌入蜂蜜綴在酥香豆塔餅皮上，也是我們的經典不敗款。</p></div>
        <hr>
        <dl class="bean-tart-specs">
          <div><dt>規格</dt><dd>6入、9入</dd></div>
          <div><dt>保存方式</dt><dd>可常溫保存，賞味期限詳見盒上標示，請避免放置潮濕高溫或曝曬之場所。</dd></div>
          <div><dt>其他</dt><dd>無添加防腐劑等食品添加物，天然食品效期較短，請於賞味期限內儘早食用完畢。</dd></div>
        </dl>
        <div class="bean-tart-badge"><img src="/images/icon-vlml.png" alt="奶蛋素"></div>
      </div>
    </section>
    <div class="emerald-share"><div><span>Share</span><b aria-hidden="true">f</b><b aria-hidden="true">𝕏</b><b aria-hidden="true">in</b><b aria-hidden="true">p</b></div><div class="emerald-likes" aria-label="9 個喜歡">♡ <span>9</span></div></div>
    ${souvenirRelatedCarousel(BEAN_TART_PATH, "bean-tart-related-title")}
  </section>`;
}

function shoppingGuideContent() {
  return `<section class="privacy-page shopping-guide-page" aria-labelledby="shopping-guide-title">
    <p class="privacy-lead">購買前請先閱讀退換貨須知，了解生鮮食品與商品瑕疵、毀損及出貨錯誤的處理方式。</p>
    <section class="privacy-section">
      <h2 id="shopping-guide-title">退換貨須知</h2>
      <h3>購買前請留意</h3>
      <ol>
        <li>生鮮食品依相關法令規定，可能不適用七日猶豫期；實際仍應依商品性質及法令判定。</li>
        <li>商品如有瑕疵、毀損或出貨錯誤，請儘速聯繫客服；退換貨及相關處理依適用法令與實際情況辦理。</li>
        <li>如收到商品時發現毀損或品項錯誤，請保留商品與完整包裝，並拍照留存，儘速聯繫客服。</li>
      </ol>
    </section>
    <section class="privacy-section">
      <h2>法規依據</h2>
      <ul>
        <li>《消費者保護法》第 19 條。</li>
        <li>《通訊交易解除權合理例外情事適用準則》第 2 條。</li>
      </ul>
    </section>
  </section>`;
}

function writeShoppingGuidePage() {
  const shoppingGuideFile = path.join(OUT_DIR, "購物須知", "index.html");
  ensureDir(shoppingGuideFile);
  fs.writeFileSync(shoppingGuideFile, layout({
    title: "購物須知",
    pathLabel: "/購物須知",
    content: shoppingGuideContent(),
    isAbout: true,
    hasBrandedHero: true,
    heroSource: "/images/headtitle-bg2.jpg",
  }));
}

function pageContent(page) {
  const localPath = localPathFromUrl(page.url);
  if (localPath === "/404-error") {
    return `<section class="not-found-page" aria-labelledby="not-found-title">
      <div class="not-found-card">
        <img class="not-found-art" src="/images/photo-404-error.png" alt="404 Error">
        <h1 id="not-found-title">Page Not Found!</h1>
        <p>We are sorry, but the page you are looking for does not exist.</p>
        <a class="not-found-home" href="/">Back to Home</a>
      </div>
    </section>`;
  }
  if (localPath === "/關於森森") {
    return aboutContent();
  }
  if (localPath === PRODUCT_INTRO_PATH) {
    return storefrontCatalogContent("overview");
  }
  if (localPath === BIRTHDAY_CAKE_PATH) {
    return birthdayCakeContent();
  }
  if (localPath === ONLINE_LONG_CAKE_PATH) {
    return onlineLongCakeContent();
  }
  if (localPath === ONLINE_TEA_PARTY_PATH) {
    return onlineTeaPartyContent();
  }
  if (localPath === EMERALD_LYSK_PATH) {
    return emeraldLyskContent();
  }
  if (localPath === BEAN_TART_PATH) {
    return beanTartProductContent();
  }
  if (SOUVENIR_PRODUCT_PATHS.has(localPath)) {
    return souvenirProductContent(page);
  }
  if (CAKE_PRODUCT_PATHS.has(localPath)) {
    return birthdayCakeProductContent(page);
  }
  if (SEASONAL_CATALOGS.has(localPath)) {
    return seasonalCatalogContent(localPath);
  }
  if (localPath === "/產品介紹/伴手禮") {
    return storefrontCatalogContent("souvenir");
  }
  if (localPath === TEA_PARTY_PATH) {
    return teaPartyContent();
  }
  if (localPath === TASTE_APPLY_PATH) {
    return tasteApplyContent();
  }
  if (localPath === BOSTON_PIE_PATH) {
    return bostonPieContent();
  }
  if (localPath === BIG_BEAR_PATH) {
    return bigBearContent();
  }
  if (localPath === COUNTRY_CHEESE_PATH) {
    return countryCheeseContent();
  }
  if (localPath === ROUND_PIE_PATH) {
    return roundPieContent();
  }
  if (localPath === LONG_CAKE_PATH) {
    return longCakeContent();
  }
  if (localPath === PAIRING_PATH) {
    return pairingContent();
  }
  if (localPath === THANK_YOU_CARD_PATH) {
    return thankYouCardContent();
  }
  if (localPath === "/產品介紹/伴手禮") {
    return souvenirPageContent();
  }
  if (localPath === "/最新消息") {
    return latestNewsContent(page);
  }
  if (localPath === "/門市資訊") {
    return storeInfoContent();
  }
  if (localPath === "/常見問題") {
    return faqContent();
  }
  if (localPath === "/購物須知") {
    return shoppingGuideContent();
  }
  if (localPath === "/聯絡我們" || localPath === "/contact") {
    return contactPageContent();
  }
  if (localPath === "/customer/admin/register") return customerPageContent("register");
  if (localPath === "/customer/admin") return customerPageContent("login");
  if (localPath === "/customer/admin/backup") return customerPageContent("dashboard");
  if (localPath === "/customer") return customerPageContent("login");
  if (localPath === "/checkout") return checkoutPageContent();
  if (localPath === "/orders") return ordersPageContent();

  const markdown = markdownFromPage(page);
  if (markdown.trim()) {
    const visibleMarkdown = removeRetiredContentCards(localPath === "/最新消息"
      ? removeLatestNewsPagination(markdown)
      : markdown);
    return `<section class="content">${decorateMonthDmContent(markdownToHtml(visibleMarkdown))}</section>`;
  }
  if (page.html && page.html.trim()) {
    const visibleHtml = removeRetiredContentCardsFromHtml(sanitizeWordPressHtml(page.html));
    return `<section class="content">${decorateMonthDmContent(visibleHtml)}</section>`;
  }
  if (!markdown.trim()) {
    return `<section class="content"><div class="empty">此頁在爬取結果中沒有正文，已依標題建立本地頁面。</div></section>`;
  }
  return "";
}

function latestNewsContent(page) {
  const filters = [
    ["全部", "all", true],
    ["季節限定", "season-only"],
    ["新品上市", "new-arrival"],
    ["最新消息", "latest-news"],
    ["生日蛋糕", "sensen-coffee"],
  ];
  const filterHtml = filters.map(([label, value, active]) => `<button class="latest-news-filter${active ? " is-active" : ""}" type="button" data-news-filter="${escapeAttr(value)}" aria-pressed="${active ? "true" : "false"}">${escapeHtml(label)}</button>`).join("");
  return `<section class="latest-news-page" data-latest-news-page aria-labelledby="latest-news-heading">
    <h2 class="latest-news-sr-only" id="latest-news-heading">最新消息</h2>
    <img class="latest-news-icon" src="/images/icon-wheat.png" alt="" aria-hidden="true">
    <nav class="latest-news-filters" aria-label="最新消息分類">${filterHtml}</nav>
    <div class="latest-news-grid" data-news-list aria-live="polite"><p class="latest-news-empty">最新消息載入中…</p></div>
    <script src="/assets/latest-news.js"></script>
  </section>`;
}

function latestNewsArticleContent() {
  return `<section class="page-hero about-hero">
    <div class="hero-banner"><div class="image-slot" data-image-source="/images/headtitle-bg2.jpg"><img src="/images/headtitle-bg2.jpg" alt="頁首背景圖片"></div><div class="hero-banner-title"><p>/最新消息</p><h2 class="latest-news-article-section-title">最新消息</h2></div></div>
  </section>
  <section class="latest-news-article-page" data-latest-news-article-page aria-labelledby="latest-news-article-title">
    <img class="latest-news-article-icon" src="/images/icon-wheat.png" alt="" aria-hidden="true">
    <a class="latest-news-article-back" href="/最新消息/">← 返回最新消息</a>
    <!-- NEWS_ARTICLE_SHELL_START --><div class="latest-news-article-shell">
      <p class="latest-news-article-status" data-article-status role="status">載入文章中…</p>
      <div class="latest-news-article-image" data-article-image></div>
      <div class="latest-news-article-copy">
        <p class="latest-news-card-date" data-article-date></p>
        <p class="latest-news-article-category" data-article-category></p>
        <h1 id="latest-news-article-title" data-article-title>最新消息</h1>
        <div class="latest-news-article-content" data-article-content></div>
      </div>
    </div><!-- NEWS_ARTICLE_SHELL_END -->
    <script src="/assets/latest-news-article.js"></script>
  </section>`;
}

function removeLatestNewsPagination(markdown) {
  const lines = String(markdown || "").split(/\r?\n/);
  const paginationIndex = lines.findIndex((line) =>
    /^\[\d+\]\([^)]+\)(?:\s+\[\d+\]\([^)]+\))+\s*$/.test(line.trim()),
  );
  if (paginationIndex < 0) return markdown;
  const nextContent = lines.slice(paginationIndex + 1).find((line) => line.trim());
  if (!nextContent || !/^\[下一頁\]/.test(nextContent.trim())) return markdown;
  return lines.slice(0, paginationIndex).join("\n");
}

function removeRetiredContentCards(markdown) {
  const blocks = String(markdown || "").split(/\n\s*\n/);
  const cardStarts = [];
  for (let index = 0; index < blocks.length - 1; index += 1) {
    if (/^\s*\d{4}-\d{2}-\d{2}\s*$/.test(blocks[index]) && /\]\([^)]+\)/.test(blocks[index + 1])) {
      cardStarts.push(index);
    }
  }
  if (!cardStarts.length) return markdown;
  cardStarts.push(blocks.length);
  const removed = new Set();
  for (let card = 0; card < cardStarts.length - 1; card += 1) {
    const start = cardStarts[card];
    const end = cardStarts[card + 1];
    const linksToRetiredContent = blocks.slice(start, end).some((block) =>
      [...block.matchAll(/\]\((https?:\/\/[^)]+|\/[^)]+)\)/g)].some((match) => {
        try {
          return RETIRED_CONTENT_PATHS.has(localPathFromUrl(new URL(match[1], SOURCE_ORIGIN).href));
        } catch {
          return false;
        }
      }),
    );
    if (linksToRetiredContent) {
      for (let index = start; index < end; index += 1) removed.add(index);
    }
  }
  return blocks.filter((block, index) => !removed.has(index)).join("\n\n");
}

function removeRetiredContentCardsFromHtml(html) {
  const isRetiredReference = (value) => {
    try {
      return RETIRED_CONTENT_PATHS.has(localPathFromUrl(new URL(String(value || "").replaceAll("&amp;", "&"), SOURCE_ORIGIN).href));
    } catch {
      return false;
    }
  };
  const hasRetiredReference = (content) => [
    ...String(content || "").matchAll(/(?:href|data-image-source)=["']([^"']+)["']/gi),
    ...String(content || "").matchAll(/https?:\/\/[^\s)"']+/gi),
  ].some((match) => isRetiredReference(match[1] || match[0]));
  const cardPattern = /(?:<div class="image-grid">[\s\S]*?<\/div>\s*)?<p>\s*\d{4}-\d{2}-\d{2}\s*<\/p>[\s\S]*?<p>\s*<a\s+href="([^"]+)"[^>]*>更多<\/a>\s*<\/p>/gi;
  const withoutCards = String(html || "").replace(cardPattern, (card) => {
    return hasRetiredReference(card) ? "" : card;
  });
  const withoutNewsCards = withoutCards.replace(/<article class="news-card">[\s\S]*?<a\s+class="more"\s+href="([^"]+)"[^>]*>更多<\/a>[\s\S]*?<\/article>/gi, (card) => {
    return hasRetiredReference(card) ? "" : card;
  });
  return withoutNewsCards.replace(/<p\b[^>]*>[\s\S]*?<\/p>/gi, (paragraph) => {
    return hasRetiredReference(paragraph) ? "" : paragraph;
  }).replace(/[ \t]+\n/g, "\n");
}

function decorateMonthDmContent(html) {
  return html
    .replace(/<h4>\s*彌月禮盒DM下載\s*⟶\s*<\/h4>/gi, '<p class="month-dm-download"><a href="https://drive.google.com/file/d/1gB4kJcxl41n37cECHSsaaqRxJhWQ1Znn/view?usp=drive_link" target="_blank" rel="noreferrer">彌月禮盒DM下載 ⟶</a></p>')
    .replace(/<p>\s*完整商品資訊及價格，請參閱彌月商品目錄!\s*<\/p>/gi, '<p class="month-dm-note">完整商品資訊及價格，請參閱彌月商品目錄!</p>');
}

function sanitizeWordPressHtml(html) {
  return html
    .replace(/<!--[\s\S]*?-->/g, "")
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, "")
    .replace(/<iframe[\s\S]*?<\/iframe>/gi, "")
    .replace(/<a\b[^>]*>\s*<img\b([^>]*)>\s*<\/a>/gi, (match, attrs) => imageSlotHtml({ source: htmlAttribute(attrs, "src") }))
    .replace(/<img\b([^>]*)>/gi, (match, attrs) => imageSlotHtml({ source: htmlAttribute(attrs, "src") }))
    .replace(/<figure\b[^>]*>/gi, `<figure>`)
    .replace(/<h4>\s*彌月禮盒DM下載\s*⟶\s*<\/h4>/gi, '<p class="month-dm-download"><a href="https://drive.google.com/file/d/1gB4kJcxl41n37cECHSsaaqRxJhWQ1Znn/view?usp=drive_link" target="_blank" rel="noreferrer">彌月禮盒DM下載 ⟶</a></p>')
    .replace(/<p>\s*完整商品資訊及價格，請參閱彌月商品目錄!\s*<\/p>/gi, '<p class="month-dm-note">完整商品資訊及價格，請參閱彌月商品目錄!</p>')
    .replace(/\s(?:src|srcset|sizes|data-(?!image-source\b)[\w-]+)=("[^"]*"|'[^']*')/gi, "")
    .replace(/href=(["'])(https?:\/\/www\.sensen\.com\.tw[^"']*)\1/gi, (match, quote, href) => `href=${quote}${escapeAttr(routeHref(href))}${quote}`)
    .replace(/href=(["'])https?:\/\/www\.sensen\.com\.tw\/?\1/gi, `href="/"`)
    .replace(/class=(["'])([^"']*)\1/gi, (match, quote, classes) => {
      const keep = classes.split(/\s+/).filter((name) => name === "image-slot" || name === "product-image" || name === "month-dm-download" || name === "month-dm-note");
      return keep.length ? `class=${quote}${keep.join(" ")}${quote}` : "";
    })
    .replace(/style=(["'])[^"']*\1/gi, "")
    .replace(/width=(["'])[^"']*\1/gi, "")
    .replace(/height=(["'])[^"']*\1/gi, "");
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeAttr(value) {
  return escapeHtml(value).replace(/'/g, "&#39;");
}

function htmlAttribute(attributes, name) {
  const match = String(attributes || "").match(new RegExp(`${name}\\s*=\\s*["']([^"']+)["']`, "i"));
  return match ? match[1] : "";
}

function ensureDir(filePath) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
}

function copyHomeFallback() {
  const indexFile = path.join(ROOT, "index.html");
  if (fs.existsSync(indexFile)) {
    const fallback = fs.readFileSync(indexFile, "utf8");
    const description = seoDescription("森森點心坊", "/", true);
    const seoHead = `<meta name="description" content="${escapeAttr(description)}">\n  <meta name="robots" content="noindex, follow">`;
    let optimizedFallback = fallback
      .replace(/(<meta name="viewport"[^>]*>)/i, `$1\n  ${seoHead}`)
      .replace(/<title>[\s\S]*?<\/title>/i, "<title>備用首頁 – 森森點心坊</title>");
    optimizedFallback = optimizedFallback
      .replace(/\s*<a class="service-card" href="https:\/\/www\.sensen\.com\.tw\/%e7%b2%be%e7%b7%bb%e5%a4%96%e7%87%b4-355\/[\s\S]*?<\/a>/i, "")
      .replace(/\s*<section class="catering"[\s\S]*?<\/section>/i, "");
    optimizedFallback = optimizedFallback.replaceAll("/%e7%b2%be%e7%b7%bb%e5%a4%96%e7%87%b4-355/", `${encodeURI(TEA_PARTY_PATH)}/`);
    fs.writeFileSync(path.join(OUT_DIR, "standalone-home.html"), optimizedFallback);
  }
}

function copyCustom404Page() {
  const source = path.join(OUT_DIR, "404-error", "index.html");
  const destination = path.join(OUT_DIR, "404.html");
  if (fs.existsSync(source)) fs.copyFileSync(source, destination);
}

function hasImportedContentSources() {
  return [
    CRAWL_FILE,
    FALLBACK_FILE,
    ...WP_FILES,
    ...WORDPRESS_EXPORT_FILES,
  ].some((filePath) => fs.existsSync(filePath));
}

function pruneRetiredStaticSnapshot() {
  for (const localPath of RETIRED_CONTENT_PATHS) {
    const filePath = htmlFileForLocalPath(localPath);
    if (!filePath.startsWith(`${OUT_DIR}${path.sep}`) || localPath === "/") continue;
    if (fs.existsSync(filePath)) fs.rmSync(path.dirname(filePath), { recursive: true, force: true });
  }

  const sitemapJsonFile = path.join(OUT_DIR, "site-map.json");
  if (fs.existsSync(sitemapJsonFile)) {
    const entries = readJson(sitemapJsonFile).filter((page) => {
      const localPath = String(page.path || localPathFromUrl(page.url || "")).replace(/\/+$/, "") || "/";
      return !RETIRED_CONTENT_PATHS.has(localPath);
    });
    fs.writeFileSync(sitemapJsonFile, `${JSON.stringify(entries, null, 2)}\n`);
  }

  const sitemapHtmlFile = path.join(OUT_DIR, "site-map.html");
  if (fs.existsSync(sitemapHtmlFile)) {
    let html = fs.readFileSync(sitemapHtmlFile, "utf8");
    html = html.replace(/\s*<a class="directory-card" href="([^"]+)">[\s\S]*?<\/a>/gi, (card, href) => {
      const localPath = localPathFromUrl(new URL(href, SOURCE_ORIGIN).href);
      return RETIRED_CONTENT_PATHS.has(localPath) ? "" : card;
    });
    html = html.replace(/\s*<section class="directory-group">\s*<h2>[^<]*<\/h2>\s*<div class="directory-grid">\s*<\/div>\s*<\/section>/gi, "");
    fs.writeFileSync(sitemapHtmlFile, html);
  }

  const redirectsFile = path.join(OUT_DIR, "_redirects");
  if (fs.existsSync(redirectsFile)) {
    const redirects = fs.readFileSync(redirectsFile, "utf8").split(/\r?\n/).filter((line) => {
      const fields = line.trim().split(/\s+/);
      if (fields.length < 2) return true;
      return !fields.slice(0, 2).some((field) => {
        try {
          return RETIRED_CONTENT_PATHS.has(localPathFromUrl(new URL(field, SOURCE_ORIGIN).href));
        } catch {
          return false;
        }
      });
    });
    const compatibilityRedirects = [...PRODUCT_ROUTE_ALIASES]
      .map(([aliasPath, canonicalPath]) => `${encodeURI(aliasPath)}/ ${encodeURI(canonicalPath)}/ 301`);
    fs.writeFileSync(redirectsFile, `${[...new Set([...redirects, ...compatibilityRedirects])].join("\n").replace(/\n+$/, "")}\n`);
  }
}

function rewriteR2ImagePaths() {
  const imageExtensions = "(?:avif|gif|jpe?g|png|svg|webp)";
  const textExtensions = new Set([".css", ".html", ".js", ".json", ".webmanifest"]);
  const walk = (directory) => fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const filePath = path.join(directory, entry.name);
    return entry.isDirectory() ? walk(filePath) : [filePath];
  });
  if (!fs.existsSync(OUT_DIR)) return;
  for (const filePath of walk(OUT_DIR)) {
    if (!textExtensions.has(path.extname(filePath).toLowerCase())) continue;
    const isAdminAsset = filePath.startsWith(`${path.join(OUT_DIR, "admin")}${path.sep}`);
    let content = fs.readFileSync(filePath, "utf8");
    if (isAdminAsset) {
      content = content
        .replace(/(?:\.\/|\/admin\/)assets\/images\//g, "/images/admin/")
        .replace(new RegExp(`(?:\\.\\/|\\/admin\\/)assets\\/((?!js\\/|css\\/)[^\\s"'` + "\\`" + `<>]+\\.${imageExtensions})(?=[?#\\s"'` + "\\`" + `)]|$)`, "gi"), "/images/admin/$1");
    }
    content = content
      .replace(/\/assets\/images\/(?!sensen-favicon\.jpg)/g, "/images/")
      .replace(/data\/images\//g, "/images/");
    fs.writeFileSync(filePath, content);
  }
}

function syncWebpImageAssets() {
  if (!fs.existsSync(IMAGE_DATA_DIR)) return;
  const walk = (directory) => fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const filePath = path.join(directory, entry.name);
    return entry.isDirectory() ? walk(filePath) : [filePath];
  });
  for (const source of walk(IMAGE_DATA_DIR).filter((filePath) => /\.webp$/i.test(filePath))) {
    const relative = path.relative(IMAGE_DATA_DIR, source);
    const target = path.join(OUT_DIR, "assets", "images", relative);
    ensureDir(target);
    fs.copyFileSync(source, target);
  }
}

function rewriteWebpImagePaths() {
  const textExtensions = new Set([".css", ".html", ".js", ".json", ".webmanifest"]);
  const imageRoot = path.join(OUT_DIR, "assets", "images");
  const walk = (directory) => fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const filePath = path.join(directory, entry.name);
    return entry.isDirectory() ? walk(filePath) : [filePath];
  });
  const toWebp = (match, prefix, imagePath, extension, suffix = "") => {
    let decodedPath;
    try {
      decodedPath = decodeURIComponent(imagePath);
    } catch {
      decodedPath = imagePath;
    }
    const candidate = path.join(imageRoot, `${decodedPath}.${extension}`);
    const standardWebp = candidate.replace(/\.(?:jpe?g|png)$/i, ".webp");
    const collisionWebp = candidate.replace(/\.(?:jpe?g|png)$/i, `-${extension.toLowerCase()}.webp`);
    const siblingExtension = extension.toLowerCase() === "png" ? "jpg" : "png";
    const hasBasenameCollision = fs.existsSync(path.join(imageRoot, `${decodedPath}.${siblingExtension}`));
    const webp = hasBasenameCollision && fs.existsSync(collisionWebp)
      ? collisionWebp
      : (fs.existsSync(standardWebp) ? standardWebp : collisionWebp);
    if (!fs.existsSync(webp)) return match;
    const replacement = path.relative(imageRoot, webp).split(path.sep).join("/");
    return `${prefix || ""}/images/${replacement}${suffix || ""}`;
  };
  if (!fs.existsSync(OUT_DIR)) return;
  for (const filePath of walk(OUT_DIR)) {
    if (!textExtensions.has(path.extname(filePath).toLowerCase())) continue;
    let content = fs.readFileSync(filePath, "utf8");
    content = content.replace(/undefinedsensen-favicon/g, "/assets/images/sensen-favicon.jpg");
    content = content.replace(/undefined([^\s"'`<>]+)/g, (match, imagePath) => {
      const webp = path.join(imageRoot, `${imagePath}.webp`);
      return fs.existsSync(webp) ? `/images/${imagePath}.webp` : match;
    });
    content = content.replace(/\s*<link\s+rel="(?:icon|apple-touch-icon)"[^>]*sensen-favicon[^>]*>/gi, "");
    content = content.replace(/<\/head>/i, `\n  <link rel="icon" type="image/jpeg" href="/assets/images/sensen-favicon.jpg">\n  <link rel="apple-touch-icon" href="/assets/images/sensen-favicon.jpg">\n</head>`);
    content = content.replace(/(https?:\/\/www\.sensen\.com\.tw)?(?<!assets)\/images\/([^\s"'`<>?#]+)\.(jpe?g|png)([?#][^\s"'`<>)]*)?/gi, toWebp);
    fs.writeFileSync(filePath, content);
  }
}

function syncTopHouseProductDetailSnapshot() {
  TOP_HOUSE_PRODUCT_RECORDS.forEach(([title, image, price, id]) => {
    const localPath = topHouseProductPath(id);
    const filePath = htmlFileForLocalPath(localPath);
    const displayTitle = TOP_HOUSE_CARD_DETAILS.get(id)?.title || title;
    ensureDir(filePath);
    const content = normalizeHeadingStructure(productDetailShell({ localPath, kind: "top-house" }), localPath);
    const html = layout({
      title: `${displayTitle}｜頂家彌月專區 – 森森點心坊`,
      pathLabel: localPath,
      content,
      isCakeProduct: false,
      isLongCakeProduct: topHouseHeroVariantForPath(localPath) === "long-cake",
      isTopHouseProduct: true,
      heroCategoryLabel: topHouseHeroTitleForPath(localPath),
      showHero: true,
    });
    fs.writeFileSync(filePath, html);
  });
}

function rewriteEmptyCatalogPages() {
  const pages = [
    { localPath: PRODUCT_INTRO_PATH, title: "線上商城 – 森森點心坊", hasBrandedHero: true, showHero: true },
    { localPath: ONLINE_LONG_CAKE_PATH, title: "長條蛋糕 – 森森點心坊", hasBrandedHero: true, heroSource: "/images/headtitle-bg2.jpg", showHero: true },
    { localPath: ONLINE_TEA_PARTY_PATH, title: "點心餐盒 – 森森點心坊", hasBrandedHero: true, showHero: true },
    { localPath: LONG_CAKE_PATH, title: "彌月長條蛋糕 – 森森點心坊", hasBrandedHero: false, showHero: false },
    { localPath: TEA_PARTY_PATH, title: "酒會與茶會點心 – 森森點心坊", hasBrandedHero: false, showHero: false },
  ];
  for (const page of pages) {
    const filePath = htmlFileForLocalPath(page.localPath);
    ensureDir(filePath);
    const content = normalizeHeadingStructure(pageContent({
      url: `${SOURCE_ORIGIN}${page.localPath}/`,
      title: page.title,
    }), page.localPath);
    fs.writeFileSync(filePath, layout({
      title: page.title,
      pathLabel: decodeURI(page.localPath),
      content,
      hasBrandedHero: page.hasBrandedHero,
      heroSource: page.heroSource || "/images/headtitle-bg2.jpg",
      showHero: page.showHero,
    }));
  }
}

function replaceSnapshotSection(html, sectionClass, replacement) {
  const start = html.indexOf(`<section class="${sectionClass}`);
  if (start < 0) return html;
  const tokens = /<section\b|<\/section>/g;
  tokens.lastIndex = start;
  let depth = 0;
  let match;
  while ((match = tokens.exec(html))) {
    depth += match[0] === "</section>" ? -1 : 1;
    if (depth === 0) {
      const end = match.index + match[0].length;
      return `${html.slice(0, start)}${replacement}${html.slice(end)}`;
    }
  }
  return html;
}

function extractSnapshotSection(html, sectionClass) {
  const start = html.indexOf(`<section class="${sectionClass}`);
  if (start < 0) return "";
  const tokens = /<section\b|<\/section>/g;
  tokens.lastIndex = start;
  let depth = 0;
  let match;
  while ((match = tokens.exec(html))) {
    depth += match[0] === "</section>" ? -1 : 1;
    if (depth === 0) return html.slice(start, match.index + match[0].length);
  }
  return "";
}

function syncStaticSnapshotFavicon() {
  const faviconMarkup = '  <link rel="icon" type="image/jpeg" href="/assets/images/sensen-favicon.jpg">\n  <link rel="apple-touch-icon" href="/assets/images/sensen-favicon.jpg">';
  const walk = (directory) => {
    if (!fs.existsSync(directory)) return;
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const filePath = path.join(directory, entry.name);
      if (entry.isDirectory()) walk(filePath);
      else if (entry.isFile() && path.extname(filePath).toLowerCase() === ".html" && !path.relative(OUT_DIR, filePath).startsWith(`admin${path.sep}`)) {
        const html = fs.readFileSync(filePath, "utf8");
        if (html.includes("/assets/images/sensen-favicon.jpg")) continue;
        if (html.includes("/images/sensen-favicon.jpg")) {
          fs.writeFileSync(filePath, html.replaceAll("/images/sensen-favicon.jpg", "/assets/images/sensen-favicon.jpg"));
          continue;
        }
        const updated = html.replace("</head>", `${faviconMarkup}\n</head>`);
        if (updated !== html) fs.writeFileSync(filePath, updated);
      }
    }
  };
  walk(OUT_DIR);
}

function syncStaticSnapshotSeoMetadata() {
  const files = [];
  const visit = (directory) => {
    if (!fs.existsSync(directory)) return;
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const filePath = path.join(directory, entry.name);
      if (entry.isDirectory()) visit(filePath);
      else if (entry.name === "index.html") files.push(filePath);
    }
  };
  visit(OUT_DIR);

  const entries = files.map((filePath) => {
    const html = fs.readFileSync(filePath, "utf8");
    const canonical = (html.match(/<link\s+rel=["']canonical["'][^>]*href=["']([^"']+)["']/i) || [])[1];
    const title = decodeEntities(((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || "森森點心坊").trim())
      .replace(/&ndash;/g, "–");
    if (!canonical) return { filePath, html, localPath: "", title };
    try {
      return { filePath, html, localPath: localPathFromUrl(canonical), title };
    } catch {
      return { filePath, html, localPath: "", title };
    }
  });
  const publicEntries = entries.filter((entry) => entry.localPath
    && !/name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(entry.html)
    && entry.localPath !== "/404-error");
  const titleCounts = new Map();
  for (const entry of publicEntries) titleCounts.set(entry.title, (titleCounts.get(entry.title) || 0) + 1);
  const duplicatedTitles = new Set([...titleCounts].filter(([, count]) => count > 1).map(([title]) => title));

  const replaceHeadTag = (html, pattern, markup) => pattern.test(html)
    ? html.replace(pattern, markup)
    : html.replace(/<\/head>/i, `${markup}\n</head>`);

  for (const entry of entries) {
    if (!entry.localPath) continue;
    const isNotFound = entry.localPath === "/404-error";
    const isExcluded = SITEMAP_EXCLUDED_PATHS.has(entry.localPath);
    const isNoindex = isNotFound || isExcluded || /name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(entry.html);
    if (isNoindex && !isNotFound && !isExcluded) continue;

    const title = uniquePageTitle(entry.title, entry.localPath, duplicatedTitles);
    const description = seoDescription(title, entry.localPath, entry.localPath === "/");
    const canonicalPath = entry.localPath === "/" ? "/" : `${entry.localPath}/`;
    const canonical = `${SOURCE_ORIGIN}${encodeURI(canonicalPath)}`;
    let updated = entry.html
      .replace(/<title[^>]*>[\s\S]*?<\/title>/i, `<title>${escapeHtml(title)}</title>`);
    updated = replaceHeadTag(updated, /<meta\s+name=["']description["'][^>]*>/i, `<meta name="description" content="${escapeAttr(description)}">`);
    updated = replaceHeadTag(updated, /<link\s+rel=["']canonical["'][^>]*>/i, `<link rel="canonical" href="${escapeAttr(canonical)}">`);
    updated = replaceHeadTag(updated, /<meta\s+name=["']robots["'][^>]*>/i, `<meta name="robots" content="${isNoindex ? "noindex, nofollow" : "index, follow"}">`);
    updated = replaceHeadTag(updated, /<meta\s+property=["']og:title["'][^>]*>/i, `<meta property="og:title" content="${escapeAttr(title)}">`);
    updated = replaceHeadTag(updated, /<meta\s+property=["']og:description["'][^>]*>/i, `<meta property="og:description" content="${escapeAttr(description)}">`);
    updated = replaceHeadTag(updated, /<meta\s+property=["']og:url["'][^>]*>/i, `<meta property="og:url" content="${escapeAttr(canonical)}">`);
    updated = replaceHeadTag(updated, /<meta\s+property=["']og:image["'][^>]*>/i, `<meta property="og:image" content="${escapeAttr(SOCIAL_IMAGE_URL)}">`);
    updated = replaceHeadTag(updated, /<meta\s+property=["']og:image:secure_url["'][^>]*>/i, `<meta property="og:image:secure_url" content="${escapeAttr(SOCIAL_IMAGE_URL)}">`);
    updated = replaceHeadTag(updated, /<meta\s+property=["']og:image:type["'][^>]*>/i, '<meta property="og:image:type" content="image/webp">');
    updated = replaceHeadTag(updated, /<meta\s+property=["']og:image:alt["'][^>]*>/i, '<meta property="og:image:alt" content="森森點心坊">');
    updated = replaceHeadTag(updated, /<meta\s+name=["']twitter:card["'][^>]*>/i, '<meta name="twitter:card" content="summary">');
    updated = replaceHeadTag(updated, /<meta\s+name=["']twitter:title["'][^>]*>/i, `<meta name="twitter:title" content="${escapeAttr(title)}">`);
    updated = replaceHeadTag(updated, /<meta\s+name=["']twitter:description["'][^>]*>/i, `<meta name="twitter:description" content="${escapeAttr(description)}">`);
    updated = replaceHeadTag(updated, /<meta\s+name=["']twitter:image["'][^>]*>/i, `<meta name="twitter:image" content="${escapeAttr(SOCIAL_IMAGE_URL)}">`);
    updated = replaceHeadTag(updated, /<meta\s+name=["']twitter:image:alt["'][^>]*>/i, '<meta name="twitter:image:alt" content="森森點心坊">');
    if (updated !== entry.html) fs.writeFileSync(entry.filePath, updated);
  }
}

function syncStaticSnapshotStructuredData() {
  const files = [];
  const visit = (directory) => {
    if (!fs.existsSync(directory)) return;
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const filePath = path.join(directory, entry.name);
      if (entry.isDirectory()) visit(filePath);
      else if (entry.name === "index.html") files.push(filePath);
    }
  };
  visit(OUT_DIR);

  for (const filePath of files) {
    const html = fs.readFileSync(filePath, "utf8");
    if (/name=["']robots["'][^>]*content=["'][^"']*noindex/i.test(html)) continue;
    const canonical = (html.match(/<link\s+rel=["']canonical["'][^>]*href=["']([^"']+)["']/i) || [])[1];
    if (!canonical) continue;
    let localPath;
    try {
      localPath = localPathFromUrl(canonical);
    } catch {
      continue;
    }
    const title = stripTags((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || "森森點心坊");
    const descriptionTag = html.match(/<meta\s+name=["']description["'][^>]*>/i)?.[0] || "";
    const description = htmlAttributeValue(descriptionTag, "content") || seoDescription(title, localPath, localPath === "/");
    const isProduct = localPath.startsWith("/product-item/") || localPath.startsWith(`${TOP_HOUSE_PRODUCT_PATH_PREFIX}/`);
    const structuredData = structuredDataForPage({
      title,
      pathLabel: localPath,
      canonical: absoluteSiteUrl(canonical),
      description,
      isHome: localPath === "/",
      isProduct,
      content: html,
    });
    const withoutOldStructuredData = html.replace(/\s*<script\s+type=["']application\/ld\+json["'][^>]*>[\s\S]*?<\/script>/gi, "");
    const updated = structuredData
      ? withoutOldStructuredData.replace(/<\/head>/i, () => `  ${structuredData}\n</head>`)
      : withoutOldStructuredData;
    if (updated !== html) fs.writeFileSync(filePath, updated);
  }
}

function syncCustomerAccountSnapshots() {
  const pages = [
    { localPath: "/customer/admin", route: "login", title: "會員登入 – 森森點心坊" },
    { localPath: "/customer/admin/register", route: "register", title: "會員註冊 – 森森點心坊" },
    { localPath: "/customer/admin/backup", route: "dashboard", title: "會員中心 – 森森點心坊" },
    { localPath: "/customer/admin/security", route: "security", title: "帳號安全 – 森森點心坊" },
  ];
  for (const page of pages) {
    const filePath = htmlFileForLocalPath(page.localPath);
    ensureDir(filePath);
    const html = layout({
      title: page.title,
      pathLabel: page.localPath,
      content: page.route === "security" ? securityPageContent() : normalizeHeadingStructure(customerPageContent(page.route), page.localPath),
      showHero: false,
    });
    fs.writeFileSync(filePath, page.route === "security"
      ? html.replace('<meta name="robots" content="noindex, nofollow">', '<meta name="robots" content="noindex, nofollow">\n  <meta name="referrer" content="no-referrer">')
      : html);
  }
}

function syncStaticSnapshotContent() {
  const pages = [
    { localPath: "/最新消息", sectionClass: "latest-news-page", content: latestNewsContent({}) },
    { localPath: BIRTHDAY_CAKE_PATH, sectionClass: "cake-page", content: birthdayCakeContent() },
    { localPath: "/產品介紹/伴手禮", sectionClass: "souvenir-page", content: storefrontCatalogContent("souvenir") },
    { localPath: TEA_PARTY_PATH, sectionClass: "tea-party-page", content: teaPartyContent() },
    { localPath: BOSTON_PIE_PATH, sectionClass: "boston-page", content: bostonPieContent() },
    { localPath: BIG_BEAR_PATH, sectionClass: "big-bear-page", content: bigBearContent() },
    { localPath: COUNTRY_CHEESE_PATH, sectionClass: "big-bear-page country-cheese-page", content: countryCheeseContent() },
    { localPath: ROUND_PIE_PATH, sectionClass: "round-pie-page", content: roundPieContent() },
    { localPath: LONG_CAKE_PATH, sectionClass: "long-cake-page", content: longCakeContent() },
    { localPath: PAIRING_PATH, sectionClass: "pairing-page", content: pairingContent() },
    { localPath: "/門市資訊", sectionClass: "store-info-page", content: storeInfoContent() },
    { localPath: "/常見問題", sectionClass: "faq-page", content: faqContent() },
  ];
  for (const page of pages) {
    const filePath = htmlFileForLocalPath(page.localPath);
    if (!fs.existsSync(filePath)) continue;
    const html = fs.readFileSync(filePath, "utf8");
    let snapshot = html;
    if (page.localPath === "/常見問題") {
      snapshot = snapshot
        .replace(/<\/script>\s*<\/script>/g, "</script>")
        .replace(/<script>\s*\(\(\) => \{\s*document\.querySelectorAll\('\.faq-item > button'\)[\s\S]*?<\/script>/g, "")
        .replace(/\n{4,}/g, "\n\n");
    }
    let updated = replaceSnapshotSection(snapshot, page.sectionClass, page.content);
    if (page.localPath === "/常見問題") {
      const inlineSource = page.content.match(/<script>([\s\S]*?)<\/script>/i)?.[1]?.trim();
      if (inlineSource) {
        const digest = crypto.createHash("sha256").update(inlineSource).digest("hex").slice(0, 20);
        updated = updated.replaceAll(`<script src="/assets/inline/${digest}.js"></script>`, "");
        updated = updated.replace(/\n{3,}(?=  <\/main>)/g, "\n\n");
      }
    }
    if (page.localPath === BIRTHDAY_CAKE_PATH) {
      updated = updated.replace(/<script(?:\s[^>]*)?>[\s\S]*?toggleCakeProducts[\s\S]*?<\/script>/g, "");
      updated = updated.replace(/<script id="cake-load-more-script">[\s\S]*?<\/script>/g, "");
    }
    if (page.localPath === BIRTHDAY_CAKE_PATH || page.localPath === "/產品介紹/伴手禮") {
      updated = updated.replace(/\s*<script[^>]*src="\/assets\/storefront-products\.js(?:\?[^"']*)?"[^>]*><\/script>/g, "");
      if (updated.includes("data-storefront-catalog")) {
        updated = updated.replace("</main>", `<script src="${STOREFRONT_PRODUCTS_SCRIPT_URL}"></script>\n</main>`);
      }
    }
    updated = updated.replace(/\/assets\/storefront-products\.js(?:\?[^"']*)?/g, STOREFRONT_PRODUCTS_SCRIPT_URL);
    if (TOP_HOUSE_PAGE_PATHS.has(page.localPath) && !updated.includes('/assets/storefront-products.js')) {
      updated = updated.replace('</body>', `  <script src="${STOREFRONT_PRODUCTS_SCRIPT_URL}"></script>\n</body>`);
    }
    if (TOP_HOUSE_PAGE_PATHS.has(page.localPath) && !updated.includes('/assets/top-house-purchase.js')) {
      updated = updated.replace('</body>', '  <script src="/assets/top-house-purchase.js"></script>\n</body>');
    }
    if (updated !== html) fs.writeFileSync(filePath, updated);
  }

  const checkoutFile = htmlFileForLocalPath("/checkout");
  if (fs.existsSync(checkoutFile)) {
    const html = fs.readFileSync(checkoutFile, "utf8");
    const checkoutSection = extractSnapshotSection(checkoutPageContent(), "checkout-layout");
    const updated = checkoutSection ? replaceSnapshotSection(html, "checkout-layout", checkoutSection) : html;
    if (updated !== html) fs.writeFileSync(checkoutFile, updated);
  }

  const topHouseFile = htmlFileForLocalPath("/頂家彌月");
  if (fs.existsSync(topHouseFile)) {
    const html = fs.readFileSync(topHouseFile, "utf8");
    const updated = html
      .replace(/<title>頂家彌月\s*[–|-]\s*森森點心坊<\/title>/, "<title>頂家彌月專區 – 森森點心坊</title>")
      .replace(/(<div class="hero-banner-title"><p>\/頂家彌月<\/p><h1>)[^<]+(<\/h1>)/, "$1頂家彌月專區$2");
    if (updated !== html) fs.writeFileSync(topHouseFile, updated);
  }
}

function syncHomeSnapshotContent() {
  const homeFile = path.join(OUT_DIR, "index.html");
  if (!fs.existsSync(homeFile)) return;
  const html = fs.readFileSync(homeFile, "utf8");
  const generated = layout({
    title: "森森點心坊",
    pathLabel: "/",
    content: normalizeHeadingStructure(homeContent(), "/"),
    isHome: true,
  });
  const generatedMain = generated.match(/<main class="home-main">[\s\S]*?<\/main>/)?.[0];
  if (!generatedMain) return;
  const updated = html.replace(/<main class="home-main">[\s\S]*?<\/main>/, generatedMain);
  if (updated !== html) fs.writeFileSync(homeFile, updated);
}

function syncNewProductImageGalleries() {
  for (const image of [...NEW_PRODUCT_IMAGE_GALLERIES.souvenirs, ...NEW_PRODUCT_IMAGE_GALLERIES.birthdayCakes]) {
    const source = path.join(IMAGE_DATA_DIR, image);
    const target = path.join(OUT_DIR, "assets", "images", image);
    if (fs.existsSync(source)) fs.copyFileSync(source, target);
  }
  for (const image of RETIRED_SOUVENIR_IMAGE_FILES) {
    const target = path.join(OUT_DIR, "assets", "images", image);
    if (fs.existsSync(target)) fs.rmSync(target, { force: true });
  }

  const birthdayFile = htmlFileForLocalPath(BIRTHDAY_CAKE_PATH);
  if (fs.existsSync(birthdayFile)) {
    const html = fs.readFileSync(birthdayFile, "utf8");
    const updated = html.replace(/<section class="new-product-image-gallery" aria-labelledby="new-birthday-cake-images-title">[\s\S]*?<\/section>/, "");
    if (updated !== html) fs.writeFileSync(birthdayFile, updated);
  }

  const souvenirFile = htmlFileForLocalPath("/產品介紹/伴手禮");
  if (fs.existsSync(souvenirFile)) {
    const html = fs.readFileSync(souvenirFile, "utf8");
    const updated = html.replace(/<section class="new-product-image-gallery" aria-labelledby="new-souvenir-images-title">[\s\S]*?<\/section>/, "");
    if (updated !== html) fs.writeFileSync(souvenirFile, updated);
  }
}

function rewriteStaticSnapshotNavigation() {
  const htmlFiles = [];
  const walk = (directory) => {
    if (!fs.existsSync(directory)) return;
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const filePath = path.join(directory, entry.name);
      if (entry.isDirectory()) walk(filePath);
      else if (entry.isFile() && path.extname(filePath).toLowerCase() === ".html") htmlFiles.push(filePath);
    }
  };
  walk(OUT_DIR);
  const homeFile = path.join(OUT_DIR, "index.html");
  const homeHtml = fs.existsSync(homeFile) ? fs.readFileSync(homeFile, "utf8") : "";
  const generatedHomeHtml = layout({ title: "森森點心坊", pathLabel: "/", content: "", isHome: true });
  const homeNavigation = generatedHomeHtml.match(/<header class="site-header">[\s\S]*?<\/header>/)?.[0]
    || homeHtml.match(/<header class="site-header">[\s\S]*?<\/header>/)?.[0]
    || "";
  const onlineLongCakeLink = `<a href="${encodeURI(ONLINE_LONG_CAKE_PATH)}/">長條蛋糕</a>`;
  const onlineTeaPartyLink = `<a href="${encodeURI(ONLINE_TEA_PARTY_PATH)}/">點心餐盒</a>`;
  const onlineMenuPattern = /(<div class="menu-item"><a href="[^"]*"[^>]*>線上商城[\s\S]*?<div class="submenu">[\s\S]*?)(<a href="[^"]*">)長條蛋糕(?:\(冷凍\))?(<\/a>)/;
  const onlineTeaPartyPattern = /(<div class="menu-item"><a href="[^"]*"[^>]*>線上商城[\s\S]*?<div class="submenu">[\s\S]*?)(<a href="[^"]*">)點心餐盒(<\/a>)/;
  for (const filePath of htmlFiles) {
    const html = fs.readFileSync(filePath, "utf8");
    const cleaned = removeRetiredContentCardsFromHtml(html);
    const updated = homeNavigation
      ? cleaned.replace(/<header class="site-header">[\s\S]*?<\/header>/, () => homeNavigation)
      : cleaned
        .replace(onlineMenuPattern, `$1${onlineLongCakeLink}`)
        .replace(onlineTeaPartyPattern, `$1${onlineTeaPartyLink}`);
    if (updated !== html) fs.writeFileSync(filePath, updated);
  }

  const sitemapJsonFile = path.join(OUT_DIR, "site-map.json");
  if (fs.existsSync(sitemapJsonFile)) {
    const entries = readJson(sitemapJsonFile);
    const topHouseOverviewEntry = entries.find((entry) => entry.path === "/頂家彌月");
    if (topHouseOverviewEntry) topHouseOverviewEntry.title = "頂家彌月專區 – 森森點心坊";
    const topHouseEntry = entries.find((entry) => entry.path === LONG_CAKE_PATH);
    if (topHouseEntry) topHouseEntry.title = "彌月長條蛋糕 – 森森點心坊";
    const teaPartyEntry = entries.find((entry) => entry.path === TEA_PARTY_PATH);
    if (teaPartyEntry) teaPartyEntry.title = "酒會與茶會點心 – 森森點心坊";
    if (!entries.some((entry) => entry.path === ONLINE_LONG_CAKE_PATH)) {
      entries.push({
        title: "長條蛋糕 – 森森點心坊",
        url: `${SOURCE_ORIGIN}${encodeURI(ONLINE_LONG_CAKE_PATH)}/`,
        path: ONLINE_LONG_CAKE_PATH,
      });
    }
    if (!entries.some((entry) => entry.path === ONLINE_TEA_PARTY_PATH)) {
      entries.push({
        title: "點心餐盒 – 森森點心坊",
        url: `${SOURCE_ORIGIN}${encodeURI(ONLINE_TEA_PARTY_PATH)}/`,
        path: ONLINE_TEA_PARTY_PATH,
      });
    }
    fs.writeFileSync(sitemapJsonFile, `${JSON.stringify(entries, null, 2)}\n`);
  }

  const sitemapHtmlFile = path.join(OUT_DIR, "site-map.html");
  if (fs.existsSync(sitemapHtmlFile)) {
    let html = fs.readFileSync(sitemapHtmlFile, "utf8")
      .replace(/(<section class="directory-group">\s*<h2>)頂家彌月(<\/h2>)/, "$1頂家彌月專區$2")
      .replace(/(<a class="directory-card" href="\/頂家彌月">\s*<span>)頂家彌月\s+–\s+森森點心坊(<\/span>)/, "$1頂家彌月專區 – 森森點心坊$2")
      .replace(/(<a class="directory-card" href="\/頂家彌月\/彌月長條蛋糕">\s*<span>)[^<]+(<\/span>)/, "$1彌月長條蛋糕 – 森森點心坊$2")
      .replace(/(<a class="directory-card" href="\/茶會點心-tea-party">\s*<span>)[^<]+(<\/span>)/, "$1酒會與茶會點心 – 森森點心坊$2");
    if (!html.includes(`href="${ONLINE_LONG_CAKE_PATH}"`)) {
      const card = `<a class="directory-card" href="${ONLINE_LONG_CAKE_PATH}"><span>長條蛋糕 – 森森點心坊</span><small>${ONLINE_LONG_CAKE_PATH}</small></a>`;
      html = html.replace(/(<section class="directory-group">\s*<h2>產品介紹<\/h2>\s*<div class="directory-grid">[\s\S]*?)(\s*<\/div>\s*<\/section>)/, `$1${card}$2`);
    }
    if (!html.includes(`href="${ONLINE_TEA_PARTY_PATH}"`)) {
      const card = `<a class="directory-card" href="${ONLINE_TEA_PARTY_PATH}"><span>點心餐盒 – 森森點心坊</span><small>${ONLINE_TEA_PARTY_PATH}</small></a>`;
      html = html.replace(/(<section class="directory-group">\s*<h2>產品介紹<\/h2>\s*<div class="directory-grid">[\s\S]*?)(\s*<\/div>\s*<\/section>)/, `$1${card}$2`);
    }
    fs.writeFileSync(sitemapHtmlFile, html);
  }
}

function syncAdminFrontendSnapshot() {
  const adminFrontendDir = path.join(ROOT, "frontend", "admin");
  if (!fs.existsSync(adminFrontendDir)) return;
  const adminOutputDir = path.join(OUT_DIR, "admin");
  fs.cpSync(adminFrontendDir, adminOutputDir, { recursive: true, force: true });
  for (const file of fs.readdirSync(adminOutputDir)) {
    if (!file.endsWith(".html")) continue;
    const adminFile = path.join(adminOutputDir, file);
    const html = fs.readFileSync(adminFile, "utf8");
    const adminTitle = (html.match(/<title>(.*?)<\/title>/i) || [])[1] || "森森點心坊後台";
    const adminPath = file === "index.html" ? "/admin/" : `/admin/${file}`;
    const seoHead = `<meta name="description" content="${escapeAttr(adminTitle)}，僅供授權人員使用。">\n  <link rel="canonical" href="${SOURCE_ORIGIN}${adminPath}">\n  <meta name="robots" content="noindex, nofollow">`;
    const withoutGeneratedHead = html.replace(/\n  <meta name="description" content="[^"]*，僅供授權人員使用。">\n  <link rel="canonical" href="[^"]*">\n  <meta name="robots" content="noindex, nofollow">/g, "");
    fs.writeFileSync(adminFile, withoutGeneratedHead.replace(/(<meta name="viewport"[^>]*>)/i, `$1\n  ${seoHead}`));
  }
}

function syncProductDetailSnapshot() {
  fs.copyFileSync(path.join(__dirname, "product-detail-purchase.js"), path.join(OUT_DIR, "assets", "product-detail-purchase.js"));
  syncAutomaticProductDetailSnapshots();
  const replaceProductSection = (html, replacement) => {
    const start = html.indexOf('<section class="emerald-product-page');
    if (start < 0) return html;
    const tokens = /<section\b|<\/section>/g;
    tokens.lastIndex = start;
    let depth = 0;
    let match;
    while ((match = tokens.exec(html))) {
      depth += match[0] === "</section>" ? -1 : 1;
      if (depth === 0) {
        const end = match.index + match[0].length;
        return `${html.slice(0, start)}${replacement}${html.slice(end)}`;
      }
    }
    return html;
  };
  const htmlFiles = [];
  const walk = directory => {
    if (!fs.existsSync(directory)) return;
    for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
      const filePath = path.join(directory, entry.name);
      if (entry.isDirectory()) walk(filePath);
      else if (entry.isFile() && path.extname(filePath).toLowerCase() === ".html") htmlFiles.push(filePath);
    }
  };
  walk(OUT_DIR);
  const footerMarkup = `<footer class="footer"><span class="footer-item">© 2018 - 2026 森森點心坊. All Rights Reserved.</span><span class="footer-separator" aria-hidden="true"> | </span><span class="footer-item">Design by <a href="https://www.aq-webdesign.com/index.html" target="_blank" rel="noreferrer">A.Q.webdesign</a>.</span><span class="footer-separator" aria-hidden="true"> | </span><span class="footer-item"><a href="/%e9%9a%b1%e7%A7%81%e6%ac%8a%e6%A2%9d%e6%ac%be/">隱私權政策</a></span></footer>`;
  for (const filePath of htmlFiles) {
    const html = fs.readFileSync(filePath, "utf8");
    const relative = path.relative(OUT_DIR, filePath).split(path.sep);
    const localPath = relative.length > 1 ? `/${relative.slice(0, -1).join("/")}` : "/";
    const productId = productIdForDetailPath(localPath);
    const productDetailScriptUrl = isBostonFlavorProductPath(localPath)
      ? BOSTON_PRODUCT_DETAIL_SCRIPT_URL
      : PRODUCT_DETAIL_SCRIPT_URL;
    const isTopHousePage = localPath.startsWith(`${TOP_HOUSE_PRODUCT_PATH_PREFIX}/`);
    const isSouvenirPage = html.includes("souvenir-product-page");
    const isProductPage = (localPath.startsWith("/product-item/") || isTopHousePage) && (productId || isSouvenirPage || isTopHousePage);
    let updated = html.replace(/<footer class="footer">[\s\S]*?<\/footer>/, footerMarkup);
    if (localPath === "/") {
      updated = updated.replace(/<section class="catering-stores">[\s\S]*?<\/section>/, `<section class="catering-stores"><div class="catering-stores-panel">${storeDirectoryMarkup("catering")}</div></section>`);
    }
    if (isProductPage) {
      const kind = html.includes("bean-tart-product-page") ? "souvenir" : localPath === EMERALD_LYSK_PATH ? "emerald" : isTopHousePage ? "top-house" : "cake";
      const isLongCakePage = html.includes("long-cake-product-page") || localPath.includes("long-cake") || localPath.includes("長條蛋糕") || (kind === "top-house" && topHouseHeroVariantForPath(localPath) === "long-cake");
      const isBirthdayCakePage = kind === "cake" && (
        CAKE_PRODUCT_CATEGORY_LABELS.get(localPath) === "所有蛋糕, 生日蛋糕"
        || html.includes("birthday-cake-product-page")
        || localPath.includes("生日蛋糕")
      );
      if (productId) {
        updated = replaceProductSection(updated, productDetailShell({ localPath, kind }));
      }
      if (isSouvenirPage) {
        updated = updated.replace(/(<div class="hero-banner-title"><h1)[^>]*>[\s\S]*?<\/h1>(?:<p[^>]*>[\s\S]*?<\/p>)?(?:<img[^>]*class="souvenir-hero-icon"[^>]*>)?<\/div>/, (_, prefix) => `${prefix} data-product-hero-title>${escapeHtml(productHeadingForPath(localPath, html))}</h1></div>`);
        if (!updated.includes("souvenir-detail-icon")) {
          updated = updated.replace(/(<section class="emerald-product-page[^>]*>)/, `$1\n    <div class="souvenir-detail-icon" aria-hidden="true"><img src="/images/icon-cupcake.webp" alt=""></div>`);
        }
      } else {
        if (kind === "top-house") {
          const heroVariantClass = isLongCakePage ? " long-cake-product-hero" : "";
          updated = updated.replace(/<section class="page-hero product-detail-hero[^"]*"/, `<section class="page-hero product-detail-hero${heroVariantClass} top-house-product-hero"`);
        }
        if (isBirthdayCakePage && !updated.includes("birthday-cake-product-hero")) {
          updated = updated.replace('<section class="page-hero product-detail-hero"', '<section class="page-hero product-detail-hero birthday-cake-product-hero"');
        }
        const productTitle = escapeHtml(productHeadingForPath(localPath, html));
        const categoryMarkup = isBirthdayCakePage || isLongCakePage ? "" : "<p data-product-hero-category>產品介紹</p>";
        updated = updated.replace(/(<div class="hero-banner-title"><h1)[^>]*>[\s\S]*?<\/h1>(?:<p[^>]*>[\s\S]*?<\/p>)?(?:<img[^>]*class="souvenir-hero-icon"[^>]*>)?<\/div>/, (_, prefix) => `${prefix} data-product-hero-title>${productTitle}</h1>${categoryMarkup}</div>`);
      }
    }
    if (html.includes("data-product-paths")) {
      updated = updated.replace(/data-product-paths="[^"]*"/, `data-product-paths="${escapeAttr(JSON.stringify(storefrontProductPathMap()))}"`);
    }
    updated = updated
      .replace(/\/assets\/site\.css(?:\?[^"']*)?/g, SITE_CSS_URL)
      .replace(/\/assets\/product-detail-purchase\.js(?:\?[^"']*)?/g, productDetailScriptUrl)
      .replace(/\/assets\/home-news\.js(?:\?[^"']*)?/g, HOME_NEWS_SCRIPT_URL)
      .replace(/<dt>蛋糕吋數<\/dt>/g, "<dt>商品尺寸</dt>");
    if (updated !== html) fs.writeFileSync(filePath, updated);
  }
  // Some older static snapshots carried a birthday-cake hero on top-house
  // pages. Normalize those heroes after the product section is rebuilt.
  for (const filePath of htmlFiles) {
    const relative = path.relative(OUT_DIR, filePath).split(path.sep);
    const localPath = relative.length > 1 ? `/${relative.slice(0, -1).join("/")}` : "/";
    if (!localPath.startsWith(`${TOP_HOUSE_PRODUCT_PATH_PREFIX}/`)) continue;
    const heroVariant = topHouseHeroVariantForPath(localPath);
    const isLongCakePage = heroVariant === "long-cake";
    const html = fs.readFileSync(filePath, "utf8");
    const heroClass = isLongCakePage ? " long-cake-product-hero" : "";
    const title = productDetailTitleForPath(localPath);
    const updated = html
      .replace(/<section class="page-hero product-detail-hero[^"]*"/, `<section class="page-hero product-detail-hero${heroClass} top-house-product-hero"`)
      .replace(/(<div class="hero-banner-title"><h1)[^>]*>[\s\S]*?<\/h1>(?:<p[^>]*>[\s\S]*?<\/p>)?/, (_, prefix) => `${prefix} data-product-hero-title data-top-house-hero-title="${escapeAttr(title)}">${title}</h1>`);
    if (updated !== html) fs.writeFileSync(filePath, updated);
  }
  syncTopHouseProductDetailSnapshot();
}

function rewriteHomeNewsLink() {
  const homeFile = path.join(OUT_DIR, "index.html");
  if (!fs.existsSync(homeFile)) return;
  const html = fs.readFileSync(homeFile, "utf8");
  const updated = html.replace(/(<section class="home-section"[\s\S]*?<a href=")[^"]*("[^>]*>更多訊息<\/a>)/, (_, prefix, suffix) => `${prefix}/最新消息/${suffix}`);
  if (updated !== html) fs.writeFileSync(homeFile, updated);
}

function syncCartScriptUrls() {
  if (!fs.existsSync(OUT_DIR)) return;
  const walk = directory => fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const filePath = path.join(directory, entry.name);
    return entry.isDirectory() ? walk(filePath) : [filePath];
  });
  for (const filePath of walk(OUT_DIR)) {
    if (path.extname(filePath).toLowerCase() !== '.html') continue;
    const html = fs.readFileSync(filePath, 'utf8');
    let updated = html;
    if (html.includes('/assets/cart-drawer.js') && !html.includes(PICKUP_DATE_CALENDAR_SCRIPT_URL)) {
      updated = updated.replace(/(<script src="\/assets\/(?:checkout-page|cart-drawer)\.js(?:\?[^"']*)?"\s*><\/script>)/, `<script src="${PICKUP_DATE_CALENDAR_SCRIPT_URL}"></script>\n  $1`);
    }
    updated = updated
      .replace(/\/assets\/cart-drawer\.js(?:\?[^"']*)?/g, CART_DRAWER_SCRIPT_URL)
      .replace(/\/assets\/checkout-page\.js(?:\?[^"']*)?/g, CHECKOUT_SCRIPT_URL)
      .replace(/\/assets\/checkout\.css(?:\?[^"']*)?/g, CHECKOUT_CSS_URL);
    if (updated !== html) fs.writeFileSync(filePath, updated);
  }
}

function syncFooterLinks() {
  const footerMarkup = `<footer class="footer"><span class="footer-item">© 2018 - 2026 森森點心坊. All Rights Reserved.</span><span class="footer-separator" aria-hidden="true"> | </span><span class="footer-item">Design by <a href="https://www.aq-webdesign.com/index.html" target="_blank" rel="noreferrer">A.Q.webdesign</a>.</span><span class="footer-separator" aria-hidden="true"> | </span><span class="footer-item"><a href="/%e8%b3%bc%e7%89%a9%e9%a0%88%e7%9f%a5/">購物須知</a></span><span class="footer-separator" aria-hidden="true"> | </span><span class="footer-item"><a href="/%e9%9a%b1%e7%a7%81%e6%ac%8a%e6%A2%9d%e6%ac%be/">隱私權政策</a></span></footer>`;
  const walk = directory => fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const filePath = path.join(directory, entry.name);
    return entry.isDirectory() ? walk(filePath) : [filePath];
  });
  if (!fs.existsSync(OUT_DIR)) return;
  for (const filePath of walk(OUT_DIR)) {
    if (path.extname(filePath).toLowerCase() !== ".html") continue;
    const html = fs.readFileSync(filePath, "utf8");
    const updated = html.replace(/<footer class="footer">[\s\S]*?<\/footer>/, footerMarkup);
    if (updated !== html) fs.writeFileSync(filePath, updated);
  }
}

function externalizeInlineScripts() {
  if (!fs.existsSync(OUT_DIR)) return;
  fs.copyFileSync(path.join(__dirname, "site-navigation.js"), path.join(OUT_DIR, "assets", "site-navigation.js"));
  const inlineDir = path.join(OUT_DIR, "assets", "inline");
  fs.rmSync(inlineDir, { recursive: true, force: true });
  fs.mkdirSync(inlineDir, { recursive: true });
  const walk = directory => fs.readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
    const filePath = path.join(directory, entry.name);
    return entry.isDirectory() ? walk(filePath) : [filePath];
  });
  for (const filePath of walk(OUT_DIR)) {
    if (path.extname(filePath).toLowerCase() !== ".html") continue;
    const html = fs.readFileSync(filePath, "utf8");
    let updated = html.replace(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi, (full, attributes, body) => {
      if (/\bsrc\s*=/i.test(attributes)) return full;
      const typeMatch = attributes.match(/\btype\s*=\s*["']([^"']+)["']/i);
      const type = String(typeMatch?.[1] || "").toLowerCase();
      if (type === "application/ld+json" || type === "application/json") return full;
      if (type && !["text/javascript", "application/javascript", "module"].includes(type)) return full;
      const source = body.trim();
      if (!source) return full;
      if (source.includes(".menu-toggle") && source.includes("#site-menu")) {
        return '<script src="/assets/site-navigation.js?v=20261226-mobile-menu-1"></script>';
      }
      const digest = crypto.createHash("sha256").update(source).digest("hex").slice(0, 20);
      fs.writeFileSync(path.join(inlineDir, `${digest}.js`), `${source}\n`);
      return `<script src="/assets/inline/${digest}.js"></script>`;
    });
    if (/class=["'][^"']*\bmenu-toggle\b/.test(updated) && !updated.includes("site-navigation.js")) {
      updated = updated.replace(/<\/body>/i, '<script src="/assets/site-navigation.js?v=20261226-mobile-menu-1"></script>\n</body>');
    }
    if (updated !== html) fs.writeFileSync(filePath, updated);
  }
}

function main() {
  // The crawler/API exports are intentionally not part of the deployable repo.
  // Keep the committed static snapshot when those optional source files are absent;
  // otherwise a clean Vercel build would erase the published pages before writing
  // only the small set of built-in module pages.
  if (!hasImportedContentSources() && fs.existsSync(path.join(OUT_DIR, "index.html"))) {
    pruneRetiredStaticSnapshot();
    fs.copyFileSync(path.join(ROOT, "site.css"), path.join(OUT_DIR, "assets", "site.css"));
    fs.copyFileSync(path.join(__dirname, "storefront-products.js"), path.join(OUT_DIR, "assets", "storefront-products.js"));
    fs.copyFileSync(path.join(__dirname, "cart-drawer.js"), path.join(OUT_DIR, "assets", "cart-drawer.js"));
    fs.copyFileSync(path.join(__dirname, "pickup-date-calendar.js"), path.join(OUT_DIR, "assets", "pickup-date-calendar.js"));
    fs.copyFileSync(path.join(__dirname, "pickup-date-calendar.css"), path.join(OUT_DIR, "assets", "pickup-date-calendar.css"));
    fs.copyFileSync(path.join(__dirname, "cart-page.js"), path.join(OUT_DIR, "assets", "cart-page.js"));
    fs.copyFileSync(path.join(__dirname, "checkout-page.js"), path.join(OUT_DIR, "assets", "checkout-page.js"));
    fs.copyFileSync(path.join(__dirname, "orders-page.js"), path.join(OUT_DIR, "assets", "orders-page.js"));
    fs.copyFileSync(path.join(__dirname, "checkout.css"), path.join(OUT_DIR, "assets", "checkout.css"));
    fs.copyFileSync(path.join(__dirname, "top-house-purchase.js"), path.join(OUT_DIR, "assets", "top-house-purchase.js"));
    fs.copyFileSync(path.join(__dirname, "home-news.js"), path.join(OUT_DIR, "assets", "home-news.js"));
    fs.copyFileSync(path.join(__dirname, "latest-news.js"), path.join(OUT_DIR, "assets", "latest-news.js"));
    fs.copyFileSync(path.join(__dirname, "latest-news-article.js"), path.join(OUT_DIR, "assets", "latest-news-article.js"));
    fs.copyFileSync(path.join(__dirname, "account-security.js"), path.join(OUT_DIR, "assets", "account-security.js"));
    const faviconSource = path.join(IMAGE_DATA_DIR, "sensen-favicon.jpg");
    if (fs.existsSync(faviconSource)) {
      fs.copyFileSync(faviconSource, path.join(OUT_DIR, "assets", "images", "sensen-favicon.jpg"));
    }
    syncProductDetailTemplate();
    syncProductDetailSnapshot();
    syncAdminFrontendSnapshot();
    syncStaticSnapshotFavicon();
    syncCustomerAccountSnapshots();
    syncWebpImageAssets();
    rewriteEmptyCatalogPages();
    syncStaticSnapshotContent();
    writeShoppingGuidePage();
    syncFooterLinks();
    syncCartScriptUrls();
    syncHomeSnapshotContent();
    copyHomeFallback();
    rewriteHomeNewsLink();
    syncNewProductImageGalleries();
    rewriteStaticSnapshotNavigation();
    syncStaticSnapshotSeoMetadata();
    syncStaticSnapshotStructuredData();
    syncTeaPartyMenuAssets();
    rewriteR2ImagePaths();
    rewriteWebpImagePaths();
    writeSitemapXml();
    copyCustom404Page();
    writeRobotsTxt();
    externalizeInlineScripts();
    process.stdout.write("No crawler/export sources found; preserving the committed static site snapshot.\n");
    return;
  }
  const crawlPages = fs.existsSync(CRAWL_FILE)
    ? normalizeCrawlPayload(readJson(CRAWL_FILE))
    : [];
  const fallbackPages = fs.existsSync(FALLBACK_FILE) ? readJson(FALLBACK_FILE) : [];
  const wpPages = readWordPressPages();
  const wpExportPages = readWordPressExport();
  const supplementalPages = readSupplementalMarkdownPages();
  const sourcePages = [
    ...STORE_MODULE_PAGES.map((page) => ({ ...page, source: "sensen-store-module" })),
    { url: "https://www.sensen.com.tw/聯絡我們/", title: "聯絡我們", html: "", source: "sensen-store-module" },
    ...wpPages,
    ...crawlPages.map((page) => ({ ...page, source: "firecrawl-crawl" })),
    ...supplementalPages,
    ...wpExportPages,
    ...fallbackPages.map((page) => ({ ...page, source: "legacy-crawl" })),
  ];

  const pageMap = new Map();
  sourcePages
    .map((page) => ({ ...page, url: page.url || page.metadata?.sourceURL || page.metadata?.url }))
    .filter((page) => page.url && (page.source === "sensen-store-module" || isVisiblePage(page.url)))
    .filter((page) => !isLatestNewsPaginationPath(localPathFromUrl(page.url)))
    .forEach((page) => {
      const key = localPathFromUrl(page.url).toLocaleLowerCase();
      pageMap.set(key, mergePage(pageMap.get(key), page));
    });

  for (const page of pageMap.values()) {
    const localPath = localPathFromUrl(page.url);
    const canonicalPath = localPath.replace(/-2$/, "");
    const canonicalPage = pageMap.get(canonicalPath.toLocaleLowerCase());
    if (canonicalPath !== localPath && canonicalPage && titleFromPage(canonicalPage) === titleFromPage(page)) {
      PRODUCT_ROUTE_ALIASES.set(localPath, canonicalPath);
    }
  }
  const pages = [...pageMap.values()]
    .filter((page) => !PRODUCT_ROUTE_ALIASES.has(localPathFromUrl(page.url)))
    .filter((page) => !RETIRED_CONTENT_PATHS.has(localPathFromUrl(page.url)))
    .sort((a, b) => localPathFromUrl(a.url).localeCompare(localPathFromUrl(b.url), "zh-Hant"));
  const titleCounts = new Map();
  for (const page of pages) {
    const localPath = localPathFromUrl(page.url);
    const title = pageTitleFor(page, localPath);
    titleCounts.set(title, (titleCounts.get(title) || 0) + 1);
  }
  const duplicatedTitles = new Set([...titleCounts].filter(([, count]) => count > 1).map(([title]) => title));

  fs.rmSync(OUT_DIR, { recursive: true, force: true });
  fs.mkdirSync(path.join(OUT_DIR, "assets"), { recursive: true });
  fs.writeFileSync(path.join(OUT_DIR, ".assetsignore"), "# Dropbox conflict copies are local sync artifacts, not public site assets.\n*與 Chi Feng Kao 衝突的複本*\n");
  fs.copyFileSync(path.join(ROOT, "site.css"), path.join(OUT_DIR, "assets", "site.css"));
  fs.copyFileSync(path.join(__dirname, "cart-drawer.js"), path.join(OUT_DIR, "assets", "cart-drawer.js"));
  fs.copyFileSync(path.join(__dirname, "pickup-date-calendar.js"), path.join(OUT_DIR, "assets", "pickup-date-calendar.js"));
  fs.copyFileSync(path.join(__dirname, "pickup-date-calendar.css"), path.join(OUT_DIR, "assets", "pickup-date-calendar.css"));
  fs.copyFileSync(path.join(__dirname, "top-house-purchase.js"), path.join(OUT_DIR, "assets", "top-house-purchase.js"));
  fs.copyFileSync(path.join(__dirname, "storefront-products.js"), path.join(OUT_DIR, "assets", "storefront-products.js"));
  syncProductDetailTemplate();
  syncProductDetailSnapshot();
  fs.copyFileSync(path.join(__dirname, "drink-menu-modal.js"), path.join(OUT_DIR, "assets", "drink-menu-modal.js"));
  fs.copyFileSync(path.join(__dirname, "cart-page.js"), path.join(OUT_DIR, "assets", "cart-page.js"));
  fs.copyFileSync(path.join(__dirname, "checkout-page.js"), path.join(OUT_DIR, "assets", "checkout-page.js"));
  fs.copyFileSync(path.join(__dirname, "checkout.css"), path.join(OUT_DIR, "assets", "checkout.css"));
  fs.copyFileSync(path.join(__dirname, "orders-page.js"), path.join(OUT_DIR, "assets", "orders-page.js"));
  fs.copyFileSync(path.join(__dirname, "home-news.js"), path.join(OUT_DIR, "assets", "home-news.js"));
  fs.copyFileSync(path.join(__dirname, "latest-news.js"), path.join(OUT_DIR, "assets", "latest-news.js"));
  fs.copyFileSync(path.join(__dirname, "latest-news-article.js"), path.join(OUT_DIR, "assets", "latest-news-article.js"));
    fs.copyFileSync(path.join(__dirname, "account-security.js"), path.join(OUT_DIR, "assets", "account-security.js"));
  if (fs.existsSync(IMAGE_DATA_DIR)) {
    fs.cpSync(IMAGE_DATA_DIR, path.join(OUT_DIR, "assets", "images"), { recursive: true });
  }
  syncTeaPartyMenuAssets();
  syncAdminFrontendSnapshot();

  const home = pages.find((page) => localPathFromUrl(page.url) === "/") || pages[0];
  for (const page of pages) {
    const localPath = localPathFromUrl(page.url);
    const isAboutPage = localPath === "/關於森森" || localPath === "/產品介紹/伴手禮";
    const filePath = htmlFileForLocalPath(localPath);
    ensureDir(filePath);
    const rawContent = localPath === "/" ? homeContent(pages) : pageContent(page);
    const content = normalizeHeadingStructure(rawContent, localPath);
    fs.writeFileSync(filePath, layout({
      title: uniquePageTitle(pageTitleFor(page, localPath), localPath, duplicatedTitles),
      pathLabel: decodeURI(localPath),
      content,
      isHome: localPath === "/",
      isAbout: isAboutPage,
      isEmeraldLysk: localPath === EMERALD_LYSK_PATH,
      isCakeProduct: CAKE_PRODUCT_PATHS.has(localPath),
      isBeanTartProduct: localPath === BEAN_TART_PATH,
      isSouvenirProduct: SOUVENIR_PRODUCT_PATHS.has(localPath),
      heroCategoryLabel: SOUVENIR_PRODUCT_PATHS.has(localPath) ? "伴手禮" : CAKE_PRODUCT_CATEGORY_LABELS.get(localPath),
      hasBrandedHero: BRANDED_HERO_PATHS.has(localPath),
      showHero: localPath !== "/404-error" && localPath !== BIG_BEAR_PATH && localPath !== COUNTRY_CHEESE_PATH && localPath !== ROUND_PIE_PATH && localPath !== LONG_CAKE_PATH && localPath !== PAIRING_PATH && localPath !== THANK_YOU_CARD_PATH && localPath !== TEA_PARTY_PATH && localPath !== TASTE_APPLY_PATH && localPath !== "/聯絡我們" && localPath !== "/contact" && localPath !== "/checkout" && localPath !== "/customer" && localPath !== "/customer/admin" && localPath !== "/customer/admin/register" && localPath !== "/customer/admin/backup" && localPath !== "/cart" && localPath !== "/orders",
      heroSource: localPath === EMERALD_LYSK_PATH ? "/images/headtitle-bg3.jpg" : localPath === BIRTHDAY_CAKE_PATH ? "/images/headtitle-bg3.jpg" : localPath === BOSTON_PIE_PATH ? "/images/headtitle-bg8.jpg" : localPath === ONLINE_LONG_CAKE_PATH ? "/images/headtitle-bg2.jpg" : localPath === "/門市資訊" ? STORE_INFO_HERO_SOURCE : "/images/headtitle-bg2.jpg",
    }));
  }

  syncCustomerAccountSnapshots();
  syncStaticSnapshotFavicon();

  if (!home || localPathFromUrl(home.url) !== "/") {
    fs.writeFileSync(path.join(OUT_DIR, "index.html"), layout({
      title: "森森點心坊",
      pathLabel: "/",
      content: homeContent(pages),
      isHome: true,
    }));
  }

  fs.writeFileSync(path.join(OUT_DIR, "site-map.html"), layout({
    title: "全站頁面",
    pathLabel: "/site-map.html",
    content: `<section class="directory"><h2>全站頁面</h2><p>以下為本地複製出的站內頁面索引。圖片皆以預留位呈現。</p>${createIndex(pages)}</section>`,
  }));

  const latestNewsArticleFile = path.join(OUT_DIR, "latest-news", "article", "index.html");
  ensureDir(latestNewsArticleFile);
  fs.writeFileSync(latestNewsArticleFile, layout({
    title: "最新消息",
    pathLabel: "/最新消息文章",
    content: latestNewsArticleContent(),
    showHero: false,
  }));

  const privacyFile = path.join(OUT_DIR, "隱私權條款", "index.html");
  ensureDir(privacyFile);
  const privacyHtml = layout({
    title: "隱私權政策",
    pathLabel: "/隱私權條款",
    content: `<section class="privacy-page">
      <p class="privacy-lead">非常歡迎您光臨「森森點心坊網站」（以下簡稱本網站），為了讓您能夠安心的使用本網站的各項服務與資訊，特此向您說明本網站的隱私權保護政策，以保障您的權益，請您詳閱下列內容：</p>
      <section class="privacy-section"><h2>一、隱私權保護政策的適用範圍</h2><p>隱私權保護政策內容，包括本網站如何處理在您使用網站服務時收集到的個人識別資料。隱私權保護政策不適用於本網站以外的相關連結網站，也不適用於非本網站所委託或參與管理的人員。</p></section>
      <section class="privacy-section"><h2>二、個人資料的蒐集、處理及利用方式</h2><ul><li>當您造訪本網站或使用本網站所提供之功能服務時，我們將視該服務功能性質，請您提供必要的個人資料，並在該特定目的範圍內處理及利用您的個人資料；非經您書面同意，本網站不會將個人資料用於其他用途。</li><li>本網站在您使用服務信箱、問卷調查等互動性功能時，會保留您所提供的姓名、電子郵件地址、聯絡方式及使用時間等。</li><li>於一般瀏覽時，伺服器會自行記錄相關行徑，包括您使用連線設備的 IP 位址、使用時間、使用的瀏覽器、瀏覽及點選資料記錄等，做為我們增進網站服務的參考依據，此記錄為內部應用，決不對外公佈。</li><li>為提供精確的服務，我們會將收集的問卷調查內容進行統計與分析，分析結果之統計數據或說明文字呈現，除供內部研究外，我們會視需要公佈統計數據及說明文字，但不涉及特定個人之資料。</li></ul></section>
      <section class="privacy-section"><h2>三、資料之保護</h2><ul><li>本網站主機均設有防火牆、防毒系統等相關的各項資訊安全設備及必要的安全防護措施，加以保護網站及您的個人資料採用嚴格的保護措施，只由經過授權的人員才能接觸您的個人資料，相關處理人員皆簽有保密合約，如有違反保密義務者，將會受到相關的法律處分。</li><li>如因業務需要有必要委託其他單位提供服務時，本網站亦會嚴格要求其遵守保密義務，並且採取必要檢查程序以確定其將確實遵守。</li></ul></section>
      <section class="privacy-section"><h2>四、網站對外的相關連結</h2><p>本網站的網頁提供其他網站的網路連結，您也可經由本網站所提供的連結，點選進入其他網站。但該連結網站不適用本網站的隱私權保護政策，您必須參考該連結網站中的隱私權保護政策。</p></section>
      <section class="privacy-section"><h2>五、與第三人共用個人資料之政策</h2><p>本網站絕不會提供、交換、出租或出售任何您的個人資料給其他個人、團體、私人企業或公務機關，但有法律依據或合約義務者，不在此限。</p><p>前項但書之情形包括不限於：</p><ul><li>經由您書面同意。</li><li>法律明文規定。</li><li>為免除您生命、身體、自由或財產上之危險。</li><li>與公務機關或學術研究機構合作，基於公共利益為統計或學術研究而有必要，且資料經過提供者處理或蒐集者依其揭露方式無從識別特定之當事人。</li><li>當您在網站的行為，違反服務條款或可能損害或妨礙網站與其他使用者權益或導致任何人遭受損害時，經網站管理單位研析揭露您的個人資料是為了辨識、聯絡或採取法律行動所必要者。</li><li>有利於您的權益。</li><li>本網站委託廠商協助蒐集、處理或利用您的個人資料時，將對委外廠商或個人善盡監督管理之責。</li></ul></section>
      <section class="privacy-section"><h2>六、Cookie 之使用</h2><p>為了提供您最佳的服務，本網站會在您的電腦中放置並取用我們的 Cookie，若您不願接受 Cookie 的寫入，您可在您使用的瀏覽器功能項中設定隱私權等級為高，即可拒絕 Cookie 的寫入，但可能會導致網站某些功能無法正常執行。</p></section>
      <section class="privacy-section"><h2>七、隱私權保護政策之修正</h2><p>本網站隱私權保護政策將因應需求隨時進行修正，修正後的條款將刊登於網站上。</p></section>
      <section class="privacy-contact"><h2>網站聯絡資訊</h2><p>有任何問題，歡迎利用本站中的 <a href="/contact/">連絡我們表單</a>。</p></section>
    </section>`,
    isAbout: true,
    hasBrandedHero: true,
    heroSource: "/images/headtitle-bg2.jpg",
  });
  fs.writeFileSync(privacyFile, privacyHtml);

  writeShoppingGuidePage();
  syncFooterLinks();

  fs.writeFileSync(path.join(OUT_DIR, "_redirects"), `${[...PRODUCT_ROUTE_ALIASES]
    .map(([aliasPath, canonicalPath]) => `${encodeURI(aliasPath)}/ ${encodeURI(canonicalPath)}/ 301`)
    .join("\n")}\n`);

  copyHomeFallback();
  copyCustom404Page();
  fs.writeFileSync(path.join(OUT_DIR, "site-map.json"), JSON.stringify(pages.map((page) => ({
    title: titleFromPage(page),
    url: page.url,
    path: localPathFromUrl(page.url),
  })), null, 2));

  rewriteR2ImagePaths();
  rewriteWebpImagePaths();
  rewriteHomeNewsLink();
  writeSitemapXml();
  writeRobotsTxt();
  externalizeInlineScripts();
  console.log(`Built ${pages.length} pages in ${path.relative(ROOT, OUT_DIR)}`);
}

if (require.main === module) main();

module.exports = { BIRTHDAY_CAKE_PATH, BIRTHDAY_CAKE_PAGE_TITLE, birthdayCakeContent, layout };
