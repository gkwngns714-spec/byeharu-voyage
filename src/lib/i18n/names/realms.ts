// NATIONS, REGIONS, GOOD CATEGORIES AND THE KOREAN HULLS IN KOREAN. Nations, regions and categories
// are keyed by their served CODE; hull classes by their served NAME (the historical form the
// server prints). A code or name with no entry prints what the server served.

export const KO_NATIONS: Readonly<Record<string, string>> = {
  PRT: '포르투갈', ESP: '카스티야-에스파냐', ENG: '잉글랜드', FRA: '프랑스', NLD: '네덜란드',
  VEN: '베네치아', GEN: '제노바', OTT: '오스만 제국', HAN: '한자 동맹', DNK: '덴마크-노르웨이',
  SWE: '스웨덴', POL: '폴란드-리투아니아', RUS: '모스크바 대공국', MAR: '모로코', PER: '사파비 페르시아',
  MUG: '무굴 제국', GUJ: '구자라트 술탄국', MLB: '말라바르', MNG: '명', JOS: '조선', JPN: '일본',
  AYU: '아유타야', BAN: '반텐', PIR: '해적단',
}

export const KO_REGIONS: Readonly<Record<string, string>> = {
  ADR: '아드리아해·이오니아해', AEG: '에게해·아나톨리아·흑해', ARA: '아라비아·페르시아만',
  ATL: '대서양 제도', BAL: '발트해·한자', BRI: '브리튼 제도', CAR: '카리브해·스페인령 본토',
  CHI: '중국 연안', EAS: '동아프리카·아프리카의 뿔', EST: '동인도·실론·버마', FRA: '프랑스·저지대',
  IBE: '이베리아', JAP: '일본·류큐', KOR: '조선', LEV: '레반트·이집트', MAG: '마그레브',
  NOR: '북아메리카 대서양 연안', OCE: '오세아니아·태평양', PAC: '태평양 아메리카', SCA: '스칸디나비아·북극',
  SOU: '동남아시아', STH: '남아메리카 대서양 연안', WES: '서지중해', WIA: '서인도', WST: '서아프리카',
}

export const KO_CATEGORIES: Readonly<Record<string, string>> = {
  spice: '향신료', cloth: '직물', metal: '금속', guns: '화기', crafts: '공예품', weapons: '무기',
  gems: '보석', medicine: '약재', books: '서적', art: '미술품', animals: '동물', grain: '곡물',
  food: '식료품', drink: '주류', tobacco: '담배', dye: '염료', 'ship-supplies': '선박 자재',
}

// A HARBOUR'S CULTURE (`ports.culture`, served on every port; world.culture_faith names them).
// Read by the city panel's Info tab (owner row 174). A culture with no entry prints as served.
export const KO_CULTURES: Readonly<Record<string, string>> = {
  latin: '라틴', anglo: '앵글로', germanic: '게르만', nordic: '노르드', islamic: '이슬람',
  swahili: '스와힐리', malay: '말레이', indic: '인도', sinic: '중화', korean: '한국',
  japanese: '일본', guinean: '기니', oceanic: '오세아니아',
}

export const KO_HULLS: Readonly<Record<string, string>> = {
  Hyeopseon: '협선', Sangseon: '상선', Byeongseon: '병선', Jounseon: '조운선', Panokseon: '판옥선',
  'Dae-panokseon': '대판옥선', Tamangseon: '탐망선', Bangpaeseon: '방패선', 'Geobukseon (turtle ship)': '거북선',
  // 0366 (Wave E, scripts/build-ships.mjs WAVE_E): every one of the 54 has its Korean name (tests/ships.more.spec.ts holds the list whole).
  // Korean and Chinese hulls by their own reading; the others as Korean writes the foreign word.
  Bergantim: '베르간팅', Schnigge: '슈니게', Balinger: '밸린저', Brigantin: '브리강탱', Galeotta: '갈레오타', Firkate: '피르카테',
  Lancaran: '란차란', Shaochuan: '초선', Bahansen: '바한선', Sahuseon: '사후선',
  Galeoncete: '갈레온세테', 'Great Galley': '그레이트 갤리', Roberge: '로베르주', 'Göke': '괴케', Wugongchuan: '오공선',
  'Galé': '갈레', Galera: '갈레라', 'Galea capitana': '갈레아 카피타나', Kalyata: '칼리아타', Parau: '파라우', Ghali: '갈리',
  Mengchong: '몽충선', Mekurabune: '메쿠라부네', Geomseon: '검선', Daemaengseon: '대맹선',
  'Nau capitânia': '나우 카피타니아', Kraweel: '크라벨', Nef: '네프', Barza: '바르차', Louchuan: '누선', 'Tekkōsen': '뎃코센',
  Friedeschiff: '프리데시프', Wafter: '와프터', Almiranta: '알미란타', Jungmaengseon: '중맹선',
  'Caravelão': '카라벨랑', Chalupa: '찰루파', Tartana: '타르타나', Boum: '붐', 'Şayka': '샤이카', Bezaisen: '벤자이센',
  Nao: '나오', Kogge: '코게', Byeongjoseon: '병조선', Kenminsen: '겐민센', Kotia: '코티아',
  Hoy: '호이', Holk: '홀크', Cocca: '코카', Caochuan: '조량선', Taforeia: '타포레이아', Hourque: '우르크', Jong: '종', 'Nave grossa': '나베 그로사',
  // 2026-11-22 second play-test: the three hulls of the starting yard (Lisbon) and the starting ship were English on a Korean screen
  Barca: '바르카', 'Caravela latina': '카라벨라 라티나', 'Nau / Carrack': '나우 / 캐랙',
  // 2026-11-22 second play-test, the rest (Waves A-D and the famous ships, scripts/build-ships.mjs): every served hull has its Korean
  // name now (tests/ships.more.spec.ts reads data/ships.generated.json whole). Same rule as above; unchecked translations.
  'Caravela redonda': '카라벨라 레돈다', 'Galeão': '갈레앙', Patache: '파타체', 'Carabela de Indias': '카라벨라 데 인디아스', Zabra: '사브라',
  Urca: '우르카', 'Galeón': '갈레온', Jacht: '야흐트', Haringbuis: '하링뷔스', Fluit: '플라위트', Pinas: '피나스', Retourschip: '레투르스힙',
  Pinnace: '피니스', Crayer: '크레이어', Bark: '바크', 'Levant Merchantman': '레반트 상선', 'Race-built Galleon': '레이스빌트 갤리언',
  Barque: '바르크', 'Caravelle normande': '노르망디 카라벨', 'Navire marchand': '나비르 마르샹', 'Galère': '갈레르', Galion: '갈리옹',
  Fusta: '푸스타', Marciliana: '마르칠리아나', 'Galea sottile': '갈레아 소틸레', 'Galea grossa': '갈레아 그로사', 'Caracca genovese': '제노바 카라카',
  'Kayık': '카이으크', 'Şebek (xebec)': '셰베크 (지벡)', 'Karamürsel': '카라뮈르셀', 'Kadırga': '카드르가', 'Baştarda': '바슈타르다',
  Dhow: '다우', Sambuk: '삼부크', Ghurab: '구라브', Baghlah: '바글라', 'Gujarati Jahaz': '구자라트 자하즈',
  Niaochuan: '조선 (새배)', Shachuan: '사선', Cangshan: '창산선', 'Junk (Fuzhou trader)': '푸저우 정크', Fuchuan: '복선',
  Kobaya: '고바야', Kobune: '고부네', Sekibune: '세키부네', Shuinsen: '슈인센', Atakebune: '아타케부네',
  'Nau da Carreira': '나우 다 카헤이라', 'Carraca grande': '대형 카라카', 'Galeón de Manila': '마닐라 갈레온', 'Galeón real': '갈레온 레알',
  Spiegelretourschip: '스피헐레투르스힙', 'East Indiaman': '동인도 무역선', 'Great Ship': '그레이트 십', 'Grand navire': '그랑 나비르',
  Galeazza: '갈레아차', Kalyon: '칼리온', 'Baştarda-i Hümayun': '바슈타르다 휘마윤', 'Hajji Jahaz': '하지 자하즈',
  'Dachuan (great junk)': '대선 (대형 정크)', 'Ō-atakebune': '오아타케부네',
  'Caravela de armada': '카라벨라 드 아르마다', 'Nau de guerra': '나우 드 게하', 'Galeón de la Plata': '라플라타 갈레온',
  'Fragata de Dunquerque': '됭케르크 프리깃', 'Gewapende fluit': '무장 플라위트', Kaperschip: '카퍼스힙', "Queen's Pinnace": '여왕의 피니스',
  'Armed Merchantman': '무장 상선', 'Frégate de course': '사략 프리깃', 'Flûte royale': '왕실 플뤼트', 'Galea bastarda': '갈레아 바스타르다',
  'Caracca armata': '무장 카라카', 'Korsan şebeği': '해적 셰베크', Mavna: '마브나', Batil: '바틸', 'Ghurab-i-jang': '전투 구라브',
  Zhanchuan: '전선', Haicang: '해창선', 'Murakami kobaya': '무라카미 고바야', 'Ō-shuinsen': '오슈인센',
  'Madre de Deus': '마드르 드 데우스', 'San Martín': '산 마르틴', Batavia: '바타비아', 'Golden Hind': '골든 하인드', 'La Couronne': '라 쿠론',
  'Galeazza di Duodo': '두오도의 갈레아차', "Turgut Reis's Kadırga": '투르구트 레이스의 카드르가', Rahimi: '라히미',
  'Baochuan (treasure ship)': '보선 (보물선)', 'San Juan Bautista': '산 후안 바우티스타',
}

// A COMPANY'S TITLE (`public.title_names`, eleven rungs), keyed by the served English name. They were the one English word on
// the Korean Trade screen (2026-11-12: "Mate: 교역 1/2").
export const KO_TITLES: Readonly<Record<string, string>> = {
  Apprentice: '견습', Mate: '항해사', Master: '선임', Captain: '선장', Shipmaster: '선주', Commodore: '제독 대리',
  Admiral: '제독', 'Grand Admiral': '대제독', 'Sea Lord': '해군경', 'Prince of the Seas': '바다의 왕자', 'Legend of the Age': '시대의 전설',
}

// THE SEAS (data/seas.json, 51 waters), keyed by the served English name: set on the chart's water and on a city's Info face.
// They were English on a Korean chart (2026-11-12).
export const KO_SEAS: Readonly<Record<string, string>> = {
  'Arctic Ocean': '북극해', 'North Atlantic Ocean': '북대서양', 'South Atlantic Ocean': '남대서양', 'Indian Ocean': '인도양',
  'North Pacific Ocean': '북태평양', 'South Pacific Ocean': '남태평양', 'Norwegian Sea': '노르웨이해', 'Barents Sea': '바렌츠해',
  'White Sea': '백해', 'North Sea': '북해', 'English Channel': '영국 해협', 'Irish Sea': '아일랜드해', 'Bay of Biscay': '비스케이만',
  'Baltic Sea': '발트해', 'Mediterranean Sea': '지중해', 'Adriatic Sea': '아드리아해', 'Ionian Sea': '이오니아해', 'Aegean Sea': '에게해',
  'Sea of Marmara': '마르마라해', 'Black Sea': '흑해', 'Gulf of Guinea': '기니만', 'Mozambique Channel': '모잠비크 해협', 'Red Sea': '홍해',
  'Gulf of Aden': '아덴만', 'Gulf of Oman': '오만만', 'Persian Gulf': '페르시아만', 'Arabian Sea': '아라비아해', 'Laccadive Sea': '래카다이브해',
  'Bay of Bengal': '벵골만', 'Andaman Sea': '안다만해', 'Strait of Malacca': '믈라카 해협', 'Java Sea': '자바해',
  'Makassar Strait': '마카사르 해협', 'Molucca Sea': '몰루카해', 'Banda Sea': '반다해', 'Timor Sea': '티모르해', 'Gulf of Thailand': '타이만',
  'South China Sea': '남중국해', 'Gulf of Tonkin': '통킹만', 'Taiwan Strait': '대만 해협', 'Visayan Sea': '비사얀해', 'Philippine Sea': '필리핀해',
  'East China Sea': '동중국해', 'Yellow Sea': '황해', 'Korea Strait': '대한 해협', 'Sea of Japan': '동해', 'Seto Inland Sea': '세토 내해',
  'Caribbean Sea': '카리브해', 'Gulf of Mexico': '멕시코만', 'Gulf of Saint Lawrence': '세인트로렌스만', 'Tasman Sea': '태즈먼해',
  // THE ZONES CUT OUT OF THE OCEANS (data/sea-zones.json, 0215): the seas of the sea conditions that are not one of the 51
  // waters above. Unchecked translations, as the rest of this table.
  // 0604: three map squares of that sea have their own names (public.map_squares.name), so a newcomer can tell them apart
  'Madeira and the Azores': '마데이라와 아조레스 제도', 'The Canaries and Senegal': '카나리아 제도와 세네갈', 'The Sahara coast': '사하라 해안',
  'European Atlantic': '유럽 대서양', 'Macaronesia and the Canary Current': '마카로네시아와 카나리아 해류', 'Angola and the Skeleton Coast': '앙골라와 해골 해안',
  'Iceland and Greenland waters': '아이슬란드·그린란드 해역', 'Brazil and the Plate': '브라질과 라플라타', 'The American shore': '아메리카 연안',
  'The Doldrums': '적도 무풍대', 'The Western Ocean': '서쪽 대양', 'East African coast': '동아프리카 연안', 'The Cape': '희망봉 해역',
  'The Roaring Forties': '노호하는 40도대', 'The Indian Ocean crossing': '인도양 횡단로', 'Japan, Pacific side': '일본 태평양 연안',
  'The Kuroshio off Shikoku and Kyushu': '시코쿠·규슈 앞 구로시오', 'Pacific Americas, north coast': '아메리카 태평양 북부 연안',
  'Pacific Americas, south coast': '아메리카 태평양 남부 연안', 'The North Pacific crossing': '북태평양 횡단로',
  'The South Pacific and the Drake Passage': '남태평양과 드레이크 해협',
}
