/**
 * A1 başlangıç müfredatı. Her satır şu sırada: en|es|fr|de|it|pt|tr|ru|ar|ja|ko|zh
 * Latin dışı yazılarda okunuş parantez içinde verilir.
 */
export const COURSE_ORDER = ['en', 'es', 'fr', 'de', 'it', 'pt', 'tr', 'ru', 'ar', 'ja', 'ko', 'zh'] as const;

export interface Term { text: string; rom?: string }
export interface Concept { id: string; emoji: string; t: Record<string, Term> }
export interface Unit { id: string; emoji: string; title: Record<'en' | 'tr' | 'de', string>; concepts: Concept[] }

const RAW: { id: string; emoji: string; title: [string, string, string]; rows: [string, string, string][] }[] = [
  { id: 'greet', emoji: '👋', title: ['Greetings', 'Selamlaşma', 'Begrüßung'], rows: [
    ['hello', '👋', 'Hello|Hola|Bonjour|Hallo|Ciao|Olá|Merhaba|Привет (privet)|مرحبا (marhaban)|こんにちは (konnichiwa)|안녕하세요 (annyeonghaseyo)|你好 (nǐ hǎo)'],
    ['goodbye', '🚪', 'Goodbye|Adiós|Au revoir|Tschüss|Arrivederci|Tchau|Hoşça kal|До свидания (do svidaniya)|مع السلامة (maʿa as-salāma)|さようなら (sayōnara)|안녕히 가세요 (annyeonghi gaseyo)|再见 (zàijiàn)'],
    ['thanks', '🙏', 'Thank you|Gracias|Merci|Danke|Grazie|Obrigado|Teşekkürler|Спасибо (spasibo)|شكرا (shukran)|ありがとう (arigatō)|감사합니다 (gamsahamnida)|谢谢 (xièxie)'],
    ['please', '🤲', 'Please|Por favor|S’il vous plaît|Bitte|Per favore|Por favor|Lütfen|Пожалуйста (pozhaluysta)|من فضلك (min faḍlak)|お願いします (onegaishimasu)|부탁합니다 (butakhamnida)|请 (qǐng)'],
    ['yes', '✅', 'Yes|Sí|Oui|Ja|Sì|Sim|Evet|Да (da)|نعم (naʿam)|はい (hai)|네 (ne)|是 (shì)'],
    ['no', '❌', 'No|No|Non|Nein|No|Não|Hayır|Нет (net)|لا (lā)|いいえ (iie)|아니요 (aniyo)|不 (bù)'],
    ['goodnight', '🌙', 'Good night|Buenas noches|Bonne nuit|Gute Nacht|Buona notte|Boa noite|İyi geceler|Спокойной ночи (spokoynoy nochi)|تصبح على خير (tuṣbiḥ ʿalā khayr)|おやすみなさい (oyasuminasai)|안녕히 주무세요 (annyeonghi jumuseyo)|晚安 (wǎn’ān)'],
    ['sorry', '😔', 'Sorry|Lo siento|Désolé|Entschuldigung|Scusa|Desculpe|Özür dilerim|Извините (izvinite)|آسف (āsif)|ごめんなさい (gomen nasai)|죄송합니다 (joesonghamnida)|对不起 (duìbuqǐ)'],
  ] },
  { id: 'numbers', emoji: '🔢', title: ['Numbers', 'Sayılar', 'Zahlen'], rows: [
    ['one', '1️⃣', 'One|Uno|Un|Eins|Uno|Um|Bir|Один (odin)|واحد (wāḥid)|一 (ichi)|하나 (hana)|一 (yī)'],
    ['two', '2️⃣', 'Two|Dos|Deux|Zwei|Due|Dois|İki|Два (dva)|اثنان (ithnān)|二 (ni)|둘 (dul)|二 (èr)'],
    ['three', '3️⃣', 'Three|Tres|Trois|Drei|Tre|Três|Üç|Три (tri)|ثلاثة (thalātha)|三 (san)|셋 (set)|三 (sān)'],
    ['four', '4️⃣', 'Four|Cuatro|Quatre|Vier|Quattro|Quatro|Dört|Четыре (chetyre)|أربعة (arbaʿa)|四 (yon)|넷 (net)|四 (sì)'],
    ['five', '5️⃣', 'Five|Cinco|Cinq|Fünf|Cinque|Cinco|Beş|Пять (pyat’)|خمسة (khamsa)|五 (go)|다섯 (daseot)|五 (wǔ)'],
    ['six', '6️⃣', 'Six|Seis|Six|Sechs|Sei|Seis|Altı|Шесть (shest’)|ستة (sitta)|六 (roku)|여섯 (yeoseot)|六 (liù)'],
    ['seven', '7️⃣', 'Seven|Siete|Sept|Sieben|Sette|Sete|Yedi|Семь (sem’)|سبعة (sabʿa)|七 (nana)|일곱 (ilgop)|七 (qī)'],
    ['ten', '🔟', 'Ten|Diez|Dix|Zehn|Dieci|Dez|On|Десять (desyat’)|عشرة (ʿashara)|十 (jū)|열 (yeol)|十 (shí)'],
  ] },
  { id: 'food', emoji: '🍎', title: ['Food & drinks', 'Yiyecek ve içecek', 'Essen & Trinken'], rows: [
    ['water', '💧', 'Water|Agua|Eau|Wasser|Acqua|Água|Su|Вода (voda)|ماء (māʾ)|水 (mizu)|물 (mul)|水 (shuǐ)'],
    ['bread', '🍞', 'Bread|Pan|Pain|Brot|Pane|Pão|Ekmek|Хлеб (khleb)|خبز (khubz)|パン (pan)|빵 (ppang)|面包 (miànbāo)'],
    ['coffee', '☕', 'Coffee|Café|Café|Kaffee|Caffè|Café|Kahve|Кофе (kofe)|قهوة (qahwa)|コーヒー (kōhī)|커피 (keopi)|咖啡 (kāfēi)'],
    ['tea', '🍵', 'Tea|Té|Thé|Tee|Tè|Chá|Çay|Чай (chay)|شاي (shāy)|お茶 (ocha)|차 (cha)|茶 (chá)'],
    ['apple', '🍎', 'Apple|Manzana|Pomme|Apfel|Mela|Maçã|Elma|Яблоко (yabloko)|تفاحة (tuffāḥa)|りんご (ringo)|사과 (sagwa)|苹果 (píngguǒ)'],
    ['milk', '🥛', 'Milk|Leche|Lait|Milch|Latte|Leite|Süt|Молоко (moloko)|حليب (ḥalīb)|牛乳 (gyūnyū)|우유 (uyu)|牛奶 (niúnǎi)'],
    ['cheese', '🧀', 'Cheese|Queso|Fromage|Käse|Formaggio|Queijo|Peynir|Сыр (syr)|جبن (jubn)|チーズ (chīzu)|치즈 (chijeu)|奶酪 (nǎilào)'],
    ['egg', '🥚', 'Egg|Huevo|Œuf|Ei|Uovo|Ovo|Yumurta|Яйцо (yaytso)|بيضة (bayḍa)|卵 (tamago)|계란 (gyeran)|鸡蛋 (jīdàn)'],
  ] },
  { id: 'family', emoji: '👨‍👩‍👧', title: ['Family', 'Aile', 'Familie'], rows: [
    ['mother', '👩', 'Mother|Madre|Mère|Mutter|Madre|Mãe|Anne|Мать (mat’)|أم (umm)|母 (haha)|어머니 (eomeoni)|母亲 (mǔqīn)'],
    ['father', '👨', 'Father|Padre|Père|Vater|Padre|Pai|Baba|Отец (otets)|أب (ab)|父 (chichi)|아버지 (abeoji)|父亲 (fùqīn)'],
    ['brother', '👦', 'Brother|Hermano|Frère|Bruder|Fratello|Irmão|Erkek kardeş|Брат (brat)|أخ (akh)|兄弟 (kyōdai)|형제 (hyeongje)|兄弟 (xiōngdì)'],
    ['sister', '👧', 'Sister|Hermana|Sœur|Schwester|Sorella|Irmã|Kız kardeş|Сестра (sestra)|أخت (ukht)|姉妹 (shimai)|자매 (jamae)|姐妹 (jiěmèi)'],
    ['son', '🧒', 'Son|Hijo|Fils|Sohn|Figlio|Filho|Oğul|Сын (syn)|ابن (ibn)|息子 (musuko)|아들 (adeul)|儿子 (érzi)'],
    ['daughter', '👶', 'Daughter|Hija|Fille|Tochter|Figlia|Filha|Kız evlat|Дочь (doch’)|ابنة (ibna)|娘 (musume)|딸 (ttal)|女儿 (nǚ’ér)'],
    ['friend', '🤝', 'Friend|Amigo|Ami|Freund|Amico|Amigo|Arkadaş|Друг (drug)|صديق (ṣadīq)|友達 (tomodachi)|친구 (chingu)|朋友 (péngyou)'],
    ['family', '🏠', 'Family|Familia|Famille|Familie|Famiglia|Família|Aile|Семья (sem’ya)|عائلة (ʿāʾila)|家族 (kazoku)|가족 (gajok)|家庭 (jiātíng)'],
  ] },
  { id: 'colors', emoji: '🎨', title: ['Colors', 'Renkler', 'Farben'], rows: [
    ['red', '🔴', 'Red|Rojo|Rouge|Rot|Rosso|Vermelho|Kırmızı|Красный (krasnyy)|أحمر (aḥmar)|赤 (aka)|빨간색 (ppalgansaek)|红色 (hóngsè)'],
    ['blue', '🔵', 'Blue|Azul|Bleu|Blau|Blu|Azul|Mavi|Синий (siniy)|أزرق (azraq)|青 (ao)|파란색 (paransaek)|蓝色 (lánsè)'],
    ['green', '🟢', 'Green|Verde|Vert|Grün|Verde|Verde|Yeşil|Зелёный (zelyonyy)|أخضر (akhḍar)|緑 (midori)|초록색 (choroksaek)|绿色 (lǜsè)'],
    ['yellow', '🟡', 'Yellow|Amarillo|Jaune|Gelb|Giallo|Amarelo|Sarı|Жёлтый (zhyoltyy)|أصفر (aṣfar)|黄色 (kiiro)|노란색 (noransaek)|黄色 (huángsè)'],
    ['black', '⚫', 'Black|Negro|Noir|Schwarz|Nero|Preto|Siyah|Чёрный (chyornyy)|أسود (aswad)|黒 (kuro)|검은색 (geomeunsaek)|黑色 (hēisè)'],
    ['white', '⚪', 'White|Blanco|Blanc|Weiß|Bianco|Branco|Beyaz|Белый (belyy)|أبيض (abyaḍ)|白 (shiro)|흰색 (huinsaek)|白色 (báisè)'],
  ] },
  { id: 'travel', emoji: '✈️', title: ['Travel', 'Seyahat', 'Reisen'], rows: [
    ['hotel', '🏨', 'Hotel|Hotel|Hôtel|Hotel|Albergo|Hotel|Otel|Гостиница (gostinitsa)|فندق (funduq)|ホテル (hoteru)|호텔 (hotel)|酒店 (jiǔdiàn)'],
    ['train', '🚆', 'Train|Tren|Train|Zug|Treno|Trem|Tren|Поезд (poyezd)|قطار (qiṭār)|電車 (densha)|기차 (gicha)|火车 (huǒchē)'],
    ['ticket', '🎫', 'Ticket|Billete|Billet|Fahrkarte|Biglietto|Bilhete|Bilet|Билет (bilet)|تذكرة (tadhkara)|切符 (kippu)|표 (pyo)|票 (piào)'],
    ['station', '🚉', 'Station|Estación|Gare|Bahnhof|Stazione|Estação|İstasyon|Вокзал (vokzal)|محطة (maḥaṭṭa)|駅 (eki)|역 (yeok)|车站 (chēzhàn)'],
    ['airport', '🛫', 'Airport|Aeropuerto|Aéroport|Flughafen|Aeroporto|Aeroporto|Havalimanı|Аэропорт (aeroport)|مطار (maṭār)|空港 (kūkō)|공항 (gonghang)|机场 (jīchǎng)'],
    ['left', '⬅️', 'Left|Izquierda|Gauche|Links|Sinistra|Esquerda|Sol|Налево (nalevo)|يسار (yasār)|左 (hidari)|왼쪽 (oenjjok)|左 (zuǒ)'],
    ['right', '➡️', 'Right|Derecha|Droite|Rechts|Destra|Direita|Sağ|Направо (napravo)|يمين (yamīn)|右 (migi)|오른쪽 (oreunjjok)|右 (yòu)'],
  ] },
];

function parseTerm(s: string): Term {
  const m = s.match(/^(.*) \((.*)\)$/);
  return m ? { text: m[1], rom: m[2] } : { text: s };
}

export const UNITS: Unit[] = RAW.map((u) => ({
  id: u.id,
  emoji: u.emoji,
  title: { en: u.title[0], tr: u.title[1], de: u.title[2] },
  concepts: u.rows.map(([id, emoji, row]) => {
    const parts = row.split('|');
    if (parts.length !== COURSE_ORDER.length) throw new Error(`course row ${id}: ${parts.length}`);
    return { id, emoji, t: Object.fromEntries(COURSE_ORDER.map((l, i) => [l, parseTerm(parts[i])])) };
  }),
}));

/** Yapay zekâ çevirisiyle doldurulmuş ünite içeriği: dil → kavram → terim */
export type AiTerms = Record<string, Record<string, Term>>;

export function termFor(c: Concept, lang: string, ai?: AiTerms): Term | undefined {
  return c.t[lang] ?? ai?.[lang]?.[c.id];
}
