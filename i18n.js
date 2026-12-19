// Loohcs図書：ことばの切り替え（生徒が見る画面）。日本語の文がそのまま鍵になります。
export const LANGS = [['ja', '日本語'], ['en', 'English'], ['zh', '中文'], ['ko', '한국어']];
const LOCALE = { ja: 'ja-JP', en: 'en-US', zh: 'zh-CN', ko: 'ko-KR' };
const KEY = 'loohcs-lang';

function pick() {
  try { const s = localStorage.getItem(KEY); if (s && LOCALE[s]) return s } catch (e) { }
  const n = (navigator.language || 'ja').toLowerCase();
  return n.startsWith('zh') ? 'zh' : n.startsWith('ko') ? 'ko' : n.startsWith('ja') ? 'ja' : n.startsWith('en') ? 'en' : 'ja';
}
export let lang = pick();
export function setLang(l) { lang = LOCALE[l] ? l : 'ja'; try { localStorage.setItem(KEY, lang) } catch (e) { } document.documentElement.lang = LOCALE[lang].slice(0, 2) === 'zh' ? 'zh-CN' : lang }
setLang(lang);

// [en, zh, ko]
const D = {
  // 画面
  '学校の本をさがす・借りる・返す・予約する': ['Find, borrow, return and reserve school books', '查找、借阅、归还、预约学校图书', '학교 책을 찾고, 빌리고, 반납하고, 예약해요'],
  '本をさがす': ['Find books', '找书', '책 찾기'],
  'マイページ': ['My page', '我的页面', '마이페이지'],
  '題名・著者・出版社・番号でさがす': ['Search by title, author, publisher or number', '按书名、作者、出版社、编号搜索', '제목·저자·출판사·번호로 검색'],
  'すべてのジャンル': ['All genres', '全部类别', '모든 장르'],
  '貸出中もふくむ': ['Include checked-out', '包括借出中', '대출 중 포함'],
  'いま借りられる本': ['Available now', '现在可借', '지금 빌릴 수 있는 책'],
  '貸出中の本': ['Checked out', '借出中的书', '대출 중인 책'],
  '棚マップで探す': ['Find on shelf map', '用书架图找', '서가 지도로 찾기'],
  '棚マップを閉じる': ['Close shelf map', '关闭书架图', '서가 지도 닫기'],
  'QRで本をひらく': ['Open a book by QR', '扫码打开书', 'QR로 책 열기'],
  '本棚の配置図です。左の A〜E と上の 1〜16 を組み合わせたのが棚番号（例：D-2）。棚を押すと、そこにある本だけが出ます。数字はその棚の冊数です。': ['This is the shelf layout. A–E on the left plus 1–16 on top make the shelf number (e.g. D-2). Tap a shelf to see only the books there. The number shows how many books it holds.', '这是书架布局图。左边的 A〜E 加上上面的 1〜16 就是书架编号（例：D-2）。点一个书架，只显示那里的书。数字是该书架的册数。', '서가 배치도입니다. 왼쪽 A~E와 위쪽 1~16을 합친 것이 서가 번호입니다(예: D-2). 서가를 누르면 그곳에 있는 책만 나옵니다. 숫자는 그 서가의 책 수입니다.'],
  'もっと見る': ['Show more', '显示更多', '더 보기'],
  '借りている本': ['Borrowing', '在借的书', '빌린 책'],
  '予約している本': ['My reservations', '我预约的书', '예약한 책'],
  'わたしの情報': ['My info', '我的信息', '내 정보'],
  '貸出の記録に使います。名前は係の人だけが見られます。': ['Used for loan records. Only library staff can see your name.', '用于借阅记录。只有图书管理员能看到你的名字。', '대출 기록에 사용합니다. 이름은 도서 담당자만 볼 수 있습니다.'],
  '名前 *': ['Name *', '姓名 *', '이름 *'],
  '保存する': ['Save', '保存', '저장'],
  'これまでに借りた本': ['Books I have borrowed', '借过的书', '지금까지 빌린 책'],
  '本のQRラベルをわくの中に写してください': ["Point the camera at the book's QR label", '请把书上的二维码放进框内', '책의 QR 라벨을 틀 안에 비춰 주세요'],
  '写真を撮って読む': ['Take a photo instead', '拍照读取', '사진을 찍어 읽기'],
  '閉じる': ['Close', '关闭', '닫기'],
  'さがす': ['Search', '找书', '찾기'],
  'QRで開く': ['Scan QR', '扫码', 'QR 스캔'],
  // 本の状態
  '貸出中（{d}まで）': ['Checked out (until {d})', '借出中（到{d}）', '대출 중 ({d}까지)'],
  '貸出中': ['Checked out', '借出中', '대출 중'],
  'あなたの取り置き中（{d}まで）': ['Held for you (until {d})', '为你保留中（到{d}）', '회원님을 위해 보관 중 ({d}까지)'],
  '予約の取り置き中': ['On hold for a reservation', '预约保留中', '예약 보관 중'],
  '借りられます': ['Available', '可以借', '대출 가능'],
  // 上の数字・お知らせ
  '蔵書（冊）': ['Books', '藏书（册）', '소장 도서'],
  '期限切れ': ['Overdue', '逾期', '연체'],
  '予約': ['Reserved', '预约', '예약'],
  '（{n}冊 借りられます）': [' ({n} ready)', '（{n}本可借）', ' ({n}권 대출 가능)'],
  '返却期限を過ぎた本が<b>{n}冊</b>あります。返して、もとの棚に戻してください。': ['You have <b>{n}</b> overdue book(s). Please return them and put them back on the shelf.', '你有<b>{n}本</b>书已逾期。请归还并放回原来的书架。', '반납 기한이 지난 책이 <b>{n}권</b> 있습니다. 반납하고 원래 서가에 돌려놓아 주세요.'],
  '予約した本が<b>{n}冊</b>借りられるようになりました。取り置きの期限までに借りてください。': ['<b>{n}</b> reserved book(s) are ready for you. Please borrow before the hold ends.', '你预约的<b>{n}本</b>书可以借了。请在保留期限前借阅。', '예약한 책 <b>{n}권</b>을 빌릴 수 있게 되었습니다. 보관 기한 안에 빌려 주세요.'],
  'マイページへ ›': ['Go to My page ›', '去我的页面 ›', '마이페이지로 ›'],
  // 一覧
  'すべて': ['All', '全部', '전체'],
  'ほか{n}': ['+{n}', '等{n}个', '외 {n}'],
  '{n}冊見つかりました': ['{n} books found', '找到{n}本', '{n}권 찾았습니다'],
  'まだ本が登録されていません。': ['No books yet.', '还没有登记图书。', '아직 등록된 책이 없습니다.'],
  '条件に合う本がありません。ことばを短くしてみてください。': ['No matching books. Try a shorter word.', '没有符合条件的书。试试更短的关键词。', '조건에 맞는 책이 없습니다. 검색어를 짧게 해 보세요.'],
  '棚{k} の本': ['Books on shelf {k}', '书架{k}的书', '서가 {k}의 책'],
  '外す': ['Clear', '取消', '해제'],
  '棚{k}': ['Shelf {k}', '书架{k}', '서가 {k}'],
  // 本の詳細
  '著者': ['Author', '作者', '저자'], '出版社': ['Publisher', '出版社', '출판사'], '出版年': ['Year', '出版年份', '출판 연도'],
  'ジャンル': ['Genre', '类别', '장르'], '置き場所': ['Location', '位置', '위치'], '蔵書番号': ['Book No.', '藏书编号', '도서 번호'],
  'ログインして借りる・予約する': ['Log in to borrow or reserve', '登录后借阅或预约', '로그인하고 빌리기·예약하기'],
  '返す': ['Return', '归还', '반납'],
  '借りる（{n}日間）': ['Borrow ({n} days)', '借阅（{n}天）', '빌리기 ({n}일)'],
  '借りる': ['Borrow', '借阅', '빌리기'],
  '予約をやめる': ['Cancel reservation', '取消预约', '예약 취소'],
  '予約する': ['Reserve', '预约', '예약하기'],
  '（いま{n}人待ち）': [' ({n} waiting)', '（现在{n}人在等）', ' (현재 {n}명 대기)'],
  'あなたの予約の本が<b>取り置き中</b>です': ['Your reserved book is <b>on hold for you</b>', '你预约的书<b>正在为你保留</b>', '예약한 책을 <b>보관 중</b>입니다'],
  '予約中：<b>{n}番目</b>': ['Reserved: <b>#{n}</b> in line', '预约中：第<b>{n}</b>位', '예약 중: <b>{n}번째</b>'],
  'この本は <b>{s}</b> にあります': ['This book is on <b>{s}</b>', '这本书在<b>{s}</b>', '이 책은 <b>{s}</b>에 있습니다'],
  // やった感
  '本を<b>もとの場所</b>に戻してください': ['Please put the book <b>back where it was</b>', '请把书放回<b>原来的位置</b>', '책을 <b>원래 자리</b>에 돌려놓아 주세요'],
  '読み終わったら、ここに戻してね': ["When you're done, put it back here", '看完后请放回这里', '다 읽으면 여기에 돌려놓아 주세요'],
  '読み終わったら、もとの場所に戻してね': ["When you're done, put it back where it was", '看完后请放回原处', '다 읽으면 원래 자리에 돌려놓아 주세요'],
  '借りました': ['Borrowed!', '借好了', '대출 완료'],
  '返却期限': ['Due date', '归还期限', '반납 기한'],
  '返すときは、このサイトの「マイページ」か本のページで<b>「返す」</b>を押してから、棚に戻してください。': ['To return it, tap <b>“Return”</b> on My page or the book page, then put it back on the shelf.', '归还时，请在本站的“我的页面”或图书页面按<b>“归还”</b>，然后放回书架。', '반납할 때는 마이페이지나 책 페이지에서 <b>‘반납’</b>을 누른 뒤 서가에 돌려놓아 주세요.'],
  '返却済み': ['Returned', '已归还', '반납 완료'],
  '<b>この本は予約している人がいます。</b>棚に戻すと、その人が借りに来ます。': ["<b>Someone has reserved this book.</b> Put it back and they'll come to borrow it.", '<b>有人预约了这本书。</b>放回书架后，那个人会来借。', '<b>이 책을 예약한 사람이 있습니다.</b> 서가에 돌려놓으면 그 사람이 빌리러 옵니다.'],
  '棚に戻しました': ['I put it back', '已放回书架', '서가에 돌려놓았어요'],
  'マイページを見る': ['See My page', '查看我的页面', '마이페이지 보기'],
  'ありがとう！またどうぞ': ['Thank you! Come again', '谢谢！欢迎再来', '감사합니다! 또 오세요'],
  // 借りる・返す・予約のお知らせ
  'ほかの人が先に借りたか、取り置き中です': ["Someone else borrowed it first, or it's on hold", '别人先借走了，或正在保留中', '다른 사람이 먼저 빌렸거나 보관 중입니다'],
  '借りられませんでした': ["Couldn't borrow", '借阅失败', '빌리지 못했습니다'],
  '返却できませんでした': ["Couldn't return", '归还失败', '반납하지 못했습니다'],
  'もう予約しています': ['Already reserved', '已经预约了', '이미 예약했습니다'],
  '予約しました。順番が来たらマイページに出ます': ["Reserved. It'll show on My page when it's your turn", '已预约。轮到你时会显示在我的页面', '예약했습니다. 차례가 되면 마이페이지에 표시됩니다'],
  '予約できませんでした': ["Couldn't reserve", '预约失败', '예약하지 못했습니다'],
  '予約をやめました': ['Reservation cancelled', '已取消预约', '예약을 취소했습니다'],
  '予約をやめられませんでした': ["Couldn't cancel", '取消失败', '예약을 취소하지 못했습니다'],
  // マイページ
  '{s} に戻してね': ['Put it back on {s}', '请放回{s}', '{s}에 돌려놓아 주세요'],
  'もとの場所に戻してね': ['Put it back where it was', '请放回原处', '원래 자리에 돌려놓아 주세요'],
  '期限切れ・': ['Overdue · ', '已逾期・', '연체 · '],
  '{d}までに返してね': ['Return by {d}', '请在{d}前归还', '{d}까지 반납해 주세요'],
  'いま借りている本はありません': ["You're not borrowing any books", '现在没有借书', '지금 빌린 책이 없습니다'],
  '{d}まで取り置き中': ['On hold until {d}', '保留到{d}', '{d}까지 보관 중'],
  '{n}番目に待っています': ['#{n} in line', '排在第{n}位', '{n}번째로 대기 중'],
  'やめる': ['Cancel', '取消', '취소'],
  '予約している本はありません。貸出中の本は、本のページから予約できます。': ['No reservations. You can reserve a checked-out book from its page.', '没有预约。借出中的书可以在图书页面预约。', '예약한 책이 없습니다. 대출 중인 책은 책 페이지에서 예약할 수 있습니다.'],
  'まだありません': ['Nothing yet', '还没有', '아직 없습니다'],
  '名前を入れてください': ['Please enter your name', '请输入姓名', '이름을 입력해 주세요'],
  '保存しました': ['Saved', '已保存', '저장했습니다'],
  '保存できませんでした': ["Couldn't save", '保存失败', '저장하지 못했습니다'],
  'はじめに名前を教えてください': ['First, tell us your name', '请先告诉我们你的名字', '먼저 이름을 알려 주세요'],
  // ログイン
  'ログイン': ['Log in', '登录', '로그인'], 'ログアウト': ['Log out', '退出登录', '로그아웃'], '（係）': [' (staff)', '（管理员）', ' (담당자)'],
  'メールアドレスかパスワードがちがいます': ['Wrong email or password', '邮箱或密码错误', '이메일 또는 비밀번호가 틀립니다'],
  'パスワードがちがいます': ['Wrong password', '密码错误', '비밀번호가 틀립니다'],
  'そのメールアドレスは登録されていません': ['That email is not registered', '该邮箱未注册', '등록되지 않은 이메일입니다'],
  'そのメールアドレスはもう登録されています。ログインしてください': ['That email is already registered. Please log in', '该邮箱已注册。请登录', '이미 등록된 이메일입니다. 로그인해 주세요'],
  'パスワードは6文字以上にしてください': ['Use at least 6 characters for your password', '密码至少需要6个字符', '비밀번호는 6자 이상으로 해 주세요'],
  'メールアドレスの形がちがいます': ["That email address doesn't look right", '邮箱格式不正确', '이메일 형식이 올바르지 않습니다'],
  'ログインの画面が閉じられました': ['The login window was closed', '登录窗口已关闭', '로그인 창이 닫혔습니다'],
  '何度もまちがえたので、しばらく待ってからためしてください': ['Too many tries. Please wait a while and try again', '尝试次数过多，请稍后再试', '너무 많이 시도했습니다. 잠시 후 다시 시도해 주세요'],
  'うまくいきませんでした（{c}）': ['Something went wrong ({c})', '出错了（{c}）', '문제가 발생했습니다 ({c})'],
  '{logo}へようこそ': ['Welcome to {logo}', '欢迎来到{logo}', '{logo}에 오신 것을 환영합니다'],
  'Loohcs生で本を借りたい方は、ログインして貸し借りをしてください。': ['Loohcs students who want to borrow books, please log in to borrow and return.', '想借书的 Loohcs 学生，请登录后借还书。', '책을 빌리고 싶은 Loohcs 학생은 로그인해서 대출·반납해 주세요.'],
  '本をさがすだけなら、ログインしなくても使えます。': ['You can search for books without logging in.', '只是找书的话，不登录也可以用。', '책 찾기만 한다면 로그인하지 않아도 됩니다.'],
  'Googleでログイン': ['Log in with Google', '用 Google 登录', 'Google로 로그인'],
  'または メールアドレスで': ['or with email', '或用邮箱', '또는 이메일로'],
  'メールアドレス': ['Email', '邮箱', '이메일'], 'パスワード': ['Password', '密码', '비밀번호'], '6文字以上': ['6+ characters', '6个字符以上', '6자 이상'],
  '新しく登録する': ['Sign up', '注册', '새로 가입'],
  'パスワードを忘れた': ['Forgot password', '忘记密码', '비밀번호를 잊었어요'],
  'ログインせずに本を見る': ['Browse without logging in', '不登录直接看书', '로그인 없이 책 보기'],
  '登録しました。確認のメールが届きます': ['Signed up. A confirmation email is on its way', '注册成功。确认邮件已发送', '가입했습니다. 확인 메일이 발송됩니다'],
  '上にメールアドレスを入れてから押してください': ['Enter your email above first', '请先在上面输入邮箱', '위에 이메일을 먼저 입력해 주세요'],
  'パスワードを決め直すメールを送りました': ['We sent you a password reset email', '已发送重设密码邮件', '비밀번호 재설정 메일을 보냈습니다'],
  // カメラ
  'カメラを使えませんでした。「写真を撮って読む」をためしてください': ["Couldn't use the camera. Try “Take a photo instead”", '无法使用相机。请试试“拍照读取”', "카메라를 사용할 수 없습니다. '사진을 찍어 읽기'를 시도해 주세요"],
  'その番号の本は見つかりませんでした（{c}）': ['No book with that number ({c})', '找不到该编号的书（{c}）', '그 번호의 책을 찾을 수 없습니다 ({c})'],
  '読み取っています…': ['Reading…', '正在读取…', '읽는 중…'],
  '読み取れませんでした。QRラベルを大きく、明るく撮ってください': ["Couldn't read it. Take a bigger, brighter photo of the QR label", '无法读取。请把二维码拍得大一点、亮一点', '읽지 못했습니다. QR 라벨을 크고 밝게 찍어 주세요'],
  'ことば': ['Language', '语言', '언어'],
  // ジャンル（大分類）
  '文学': ['Literature', '文学', '문학'], '言語学': ['Linguistics', '语言学', '언어학'], '哲学・宗教': ['Philosophy & Religion', '哲学・宗教', '철학·종교'],
  '歴史学': ['History', '历史学', '역사학'], '地理学': ['Geography', '地理学', '지리학'], '法学・政治学': ['Law & Politics', '法学・政治学', '법학·정치학'],
  '経済学・経営学': ['Economics & Business', '经济学・管理学', '경제학·경영학'], '社会学・教育学': ['Sociology & Education', '社会学・教育学', '사회학·교육학'],
  '数学': ['Mathematics', '数学', '수학'], '物理学・天文学': ['Physics & Astronomy', '物理学・天文学', '물리학·천문학'], '化学': ['Chemistry', '化学', '화학'],
  '生物学': ['Biology', '生物学', '생물학'], '地球科学': ['Earth Science', '地球科学', '지구과학'], '医学・保健': ['Medicine & Health', '医学・保健', '의학·보건'],
  '工学': ['Engineering', '工学', '공학'], '情報学': ['Informatics', '信息学', '정보학'], '農学・環境学': ['Agriculture & Environment', '农学・环境学', '농학·환경학'],
  '芸術学': ['Arts', '艺术学', '예술학'], 'スポーツ科学': ['Sports Science', '体育科学', '스포츠과학'], '家政学': ['Home Economics', '家政学', '가정학'],
  '調べもの': ['Reference', '工具书', '참고 자료'], 'マンガ・その他': ['Manga & Other', '漫画・其他', '만화·기타'], '自分で作ったジャンル': ['Custom genres', '自定义类别', '직접 만든 장르'],
  // ジャンル（小分類）
  '日本の文学': ['Japanese literature', '日本文学', '일본 문학'], '外国の文学': ['World literature', '外国文学', '외국 문학'], '児童文学・絵本': ["Children's books & picture books", '儿童文学・绘本', '아동 문학·그림책'],
  '詩・短歌・俳句': ['Poetry, tanka & haiku', '诗・短歌・俳句', '시·단카·하이쿠'], '古典': ['Classics', '古典', '고전'], '昔話・神話': ['Folktales & myths', '民间故事・神话', '옛이야기·신화'],
  '国語・日本語': ['Japanese language', '国语・日语', '국어·일본어'], '漢字': ['Kanji', '汉字', '한자'], '英語': ['English', '英语', '영어'], 'その他の外国語': ['Other languages', '其他外语', '기타 외국어'],
  '哲学・倫理': ['Philosophy & ethics', '哲学・伦理', '철학·윤리'], '宗教': ['Religion', '宗教', '종교'], '心理学': ['Psychology', '心理学', '심리학'],
  '日本史': ['Japanese history', '日本史', '일본사'], '世界史': ['World history', '世界史', '세계사'], '考古学': ['Archaeology', '考古学', '고고학'], '伝記': ['Biography', '传记', '전기'],
  '日本の地理': ['Geography of Japan', '日本地理', '일본 지리'], '世界の地理・文化': ['World geography & cultures', '世界地理・文化', '세계 지리·문화'],
  '法律': ['Law', '法律', '법률'], '政治・国際関係': ['Politics & international relations', '政治・国际关系', '정치·국제 관계'],
  '経済・お金': ['Economy & money', '经济・金钱', '경제·돈'], '仕事・会社': ['Work & companies', '工作・公司', '일·회사'],
  '社会問題・福祉': ['Social issues & welfare', '社会问题・福利', '사회 문제·복지'], '教育': ['Education', '教育', '교육'], '民俗・行事': ['Folklore & festivals', '民俗・节日', '민속·행사'],
  '算数・数学': ['Arithmetic & math', '算术・数学', '산수·수학'], '統計・データ': ['Statistics & data', '统计・数据', '통계·데이터'],
  '物理': ['Physics', '物理', '물리'], '宇宙・天文': ['Space & astronomy', '宇宙・天文', '우주·천문'],
  '物質・元素': ['Matter & elements', '物质・元素', '물질·원소'], '実験・観察': ['Experiments & observation', '实验・观察', '실험·관찰'],
  '動物': ['Animals', '动物', '동물'], '植物': ['Plants', '植物', '식물'], '微生物・遺伝': ['Microbes & genetics', '微生物・遗传', '미생물·유전'],
  '地球・気象': ['Earth & weather', '地球・气象', '지구·기상'], '地震・火山': ['Earthquakes & volcanoes', '地震・火山', '지진·화산'], '化石・恐竜': ['Fossils & dinosaurs', '化石・恐龙', '화석·공룡'],
  '人のからだ': ['The human body', '人体', '사람의 몸'], '健康・病気': ['Health & illness', '健康・疾病', '건강·질병'],
  '機械・乗り物': ['Machines & vehicles', '机械・交通工具', '기계·탈것'], '電気・エネルギー': ['Electricity & energy', '电・能源', '전기·에너지'], '建築・土木': ['Architecture & civil engineering', '建筑・土木', '건축·토목'],
  'コンピュータ・プログラミング': ['Computers & programming', '计算机・编程', '컴퓨터·프로그래밍'], 'インターネット': ['The internet', '互联网', '인터넷'],
  '農業・食料': ['Farming & food', '农业・粮食', '농업·식량'], '環境問題': ['Environmental issues', '环境问题', '환경 문제'],
  '美術・デザイン': ['Art & design', '美术・设计', '미술·디자인'], '音楽': ['Music', '音乐', '음악'], '映像・演劇': ['Film & theater', '影像・戏剧', '영상·연극'], '伝統芸能': ['Traditional performing arts', '传统艺能', '전통 예능'],
  'スポーツ': ['Sports', '体育运动', '스포츠'], '遊び・ゲーム': ['Play & games', '游戏・玩乐', '놀이·게임'],
  '料理': ['Cooking', '料理', '요리'], '衣服・手芸': ['Clothing & crafts', '服装・手工艺', '의복·수예'], 'くらし': ['Daily life', '生活', '생활'],
  '辞典・事典': ['Dictionaries & encyclopedias', '词典・百科', '사전·백과사전'], '図鑑': ['Illustrated guides', '图鉴', '도감'], '年鑑・統計資料': ['Yearbooks & statistics', '年鉴・统计资料', '연감·통계 자료'],
  '学習マンガ': ['Educational manga', '学习漫画', '학습 만화'], 'ストーリーマンガ': ['Story manga', '故事漫画', '스토리 만화'], 'その他': ['Other', '其他', '기타']
};
const IDX = { en: 0, zh: 1, ko: 2 };

export function t(ja, v) {
  let s = lang === 'ja' ? ja : (D[ja]?.[IDX[lang]] ?? ja);
  if (v) s = s.replace(/\{(\w+)\}/g, (m, k) => v[k] ?? m);
  return s;
}
// 日付：1月1日 / Jan 1 / 1월 1일
export function fmtDay(d, weekday) {
  return new Intl.DateTimeFormat(LOCALE[lang], weekday ? { month: 'short', day: 'numeric', weekday: 'short' } : { month: 'short', day: 'numeric' }).format(d);
}
// HTML の data-t（文字）・data-tp（placeholder）・data-ta（aria-label）を今のことばにする
export function applyStatic(root = document) {
  for (const el of root.querySelectorAll('[data-t]')) el.textContent = t(el.dataset.t);
  for (const el of root.querySelectorAll('[data-tp]')) el.placeholder = t(el.dataset.tp);
  for (const el of root.querySelectorAll('[data-ta]')) el.setAttribute('aria-label', t(el.dataset.ta));
}
