// Loohcs図書の設定。Firebase の「ウェブアプリ」の設定をここに貼ります（公開してよい情報です）。
export const firebaseConfig = {
  apiKey: "AIzaSyBX9e3KNssqAx8for1XEDoyUMnrz0PPeYY",
  authDomain: "loohcs-library.firebaseapp.com",
  projectId: "loohcs-library",
  storageBucket: "loohcs-library.firebasestorage.app",
  messagingSenderId: "373822153480",
  appId: "1:373822153480:web:95e8feb578f26bd91b02bd"
};

// 最初の管理者（係のリーダー）のメールアドレス。firestore.rules にも同じものを書きます。
export const ADMINS = [];

// このサイトの公開URL（QRラベルに入ります）
export const SITE_URL = 'https://stevenfridley42-tech.github.io/loohcs-library/';

export const LOAN_DAYS = 14;  // 貸出期間（日）
export const HOLD_DAYS = 3;   // 予約の取り置き期間（日）
