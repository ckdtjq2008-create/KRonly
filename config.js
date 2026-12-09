/*
 * 사이트 설정 — 비워둔 항목은 해당 버튼이 숨겨집니다.
 */
window.SITE_CONFIG = {
  // 구글 시트 "웹에 게시 → CSV" 주소. 비우면 예시 상품 표시.
  sheetCsvUrl: "https://docs.google.com/spreadsheets/d/e/2PACX-1vTNxF8Dp1LwT5Iw4uhXfovMoOM9DUa_Vav-Kxyr1-UtP7vnaJe7dal5CuI2qQ7KrFbsePGEMaLbsTTk/pub?gid=737063340&single=true&output=csv",

  // 가게 지도: 구글 시트 '가게' 탭을 "웹에 게시 → CSV"한 주소. 비우면 예시 가게 표시.
  storesCsvUrl: "",

  // 상품 등록 요청 받을 구글 폼 주소
  requestFormUrl: "",

  // 오류 제보용 구글 폼 주소. 주소 안에 {name}을 넣으면 상품명으로 바뀝니다.
  //   예) https://docs.google.com/forms/d/e/xxxx/viewform?usp=pp_url&entry.123456={name}
  reportFormUrl: "",

  // 문의: 이메일(mailto:you@example.com), 카카오 오픈채팅, 구글 폼 등
  contactUrl: "",
};
