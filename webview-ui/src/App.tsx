import { useState, useEffect } from 'react'
import './App.css'

function App() {
  // 建立一個 state 來儲存使用者名稱，預設為「載入中...」
  const [username, setUsername] = useState<string>('載入中...');

  useEffect(() => {
    // 定義處理訊息的函式
    const handleMessage = (event: MessageEvent) => {
      const message = event.data; // 這裡就是我們在 extension.ts 傳過來的物件

      // 判斷 command 是否相符
      if (message.command === 'setUserData') {
        setUsername(message.username); // 更新 React 的 state
      }
    };

    // 監聽來自 VS Code 的訊息
    window.addEventListener('message', handleMessage);

    // 清除監聽器 (React 最佳實踐)
    return () => {
      window.removeEventListener('message', handleMessage);
    };
  }, []);

  return (
    <div className="App">
      <h1>🚀 哈囉，{username}！</h1>
      <p>這段文字是透過 VS Code Message Passing 傳遞過來1525342。</p>

      <div className="card-container">
        <div className="card">⏳ 等待載入 Projects V2 資料...</div>
      </div>
    </div>
  )
}

export default App