export const newspaperSources = {
	joongang: "중앙일보",
	chosun: "조선일보",
	donga: "동아일보",
	hani: "한겨레",
	khan: "경향신문",
} as const;

export const feedSources = {
	...newspaperSources,
	damoang: "다모앙 뉴스",
	nars: "국회입법조사처 정책연구 용역",
	ccourt: "헌법재판소 선고사건",
	scourt: "대법원 주요판결 일반행정",
} as const;
