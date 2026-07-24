"use client";

import { useEffect, useMemo, useState } from "react";

type ChildId = "sora" | "hana";
type Task = {
  id: string;
  title: string;
  note: string;
  category: "まなび" | "あそび" | "せいかつ";
  time: string;
  points: number;
  icon: string;
};

const children = {
  sora: { name: "そら", grade: "4年生", color: "#5576e8", initial: "そ" },
  hana: { name: "はな", grade: "2年生", color: "#ee778f", initial: "は" },
};

const tasks: Record<ChildId, Task[]> = {
  sora: [
    { id: "math", title: "算数プリント", note: "2ページ進めよう", category: "まなび", time: "20分", points: 20, icon: "✏️" },
    { id: "pool", title: "プールであそぶ", note: "水分をわすれずに", category: "あそび", time: "60分", points: 15, icon: "🏊" },
    { id: "plant", title: "朝顔の観察", note: "絵と気づきを1つ", category: "まなび", time: "15分", points: 15, icon: "🌱" },
    { id: "dish", title: "食器をならべる", note: "夕ごはんの前に", category: "せいかつ", time: "5分", points: 10, icon: "🍽️" },
  ],
  hana: [
    { id: "read", title: "音読をする", note: "教科書を2回読もう", category: "まなび", time: "10分", points: 15, icon: "📖" },
    { id: "craft", title: "工作タイム", note: "空き箱で好きなものを", category: "あそび", time: "40分", points: 15, icon: "✂️" },
    { id: "calc", title: "けいさんカード", note: "たし算を10問", category: "まなび", time: "10分", points: 15, icon: "🔢" },
    { id: "water", title: "水やりをする", note: "ベランダのお花に", category: "せいかつ", time: "5分", points: 10, icon: "💧" },
  ],
};

const weekly = [
  { day: "月", date: "20", state: "done" },
  { day: "火", date: "21", state: "done" },
  { day: "水", date: "22", state: "done" },
  { day: "木", date: "23", state: "done" },
  { day: "金", date: "24", state: "today" },
  { day: "土", date: "25", state: "fun" },
  { day: "日", date: "26", state: "rest" },
];

export default function Home() {
  const [child, setChild] = useState<ChildId>("sora");
  const [completed, setCompleted] = useState<Record<ChildId, string[]>>({ sora: ["math"], hana: ["read", "water"] });
  const [ready, setReady] = useState(false);
  const [parentOpen, setParentOpen] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("natsunote-progress");
    if (saved) {
      try { setCompleted(JSON.parse(saved)); } catch { /* keep sample state */ }
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) localStorage.setItem("natsunote-progress", JSON.stringify(completed));
  }, [completed, ready]);

  const todayTasks = tasks[child];
  const doneIds = completed[child] || [];
  const points = useMemo(
    () => todayTasks.filter((task) => doneIds.includes(task.id)).reduce((sum, task) => sum + task.points, 0),
    [todayTasks, doneIds]
  );
  const percent = Math.round((doneIds.length / todayTasks.length) * 100);

  function toggleTask(id: string) {
    setCompleted((current) => {
      const list = current[child] || [];
      return { ...current, [child]: list.includes(id) ? list.filter((item) => item !== id) : [...list, id] };
    });
  }

  return (
    <main>
      <header className="topbar">
        <a className="brand" href="#today" aria-label="なつノート ホーム">
          <span className="sun-mark">☀</span>
          <span>なつノート</span>
        </a>
        <nav aria-label="メインメニュー">
          <a className="active" href="#today">きょう</a>
          <a href="#calendar">カレンダー</a>
          <a href="#memories">おもいで</a>
        </nav>
        <button className="parent-button" onClick={() => setParentOpen(!parentOpen)}>
          <span>保護者</span><span aria-hidden="true">⚙</span>
        </button>
      </header>

      {parentOpen && (
        <section className="parent-panel" aria-label="保護者メニュー">
          <div><strong>保護者メモ</strong><span>今日は外遊びの前に宿題を1つ終える約束です。</span></div>
          <button onClick={() => setParentOpen(false)}>閉じる</button>
        </section>
      )}

      <section className="hero" id="today">
        <div>
          <p className="eyebrow">7月24日 金曜日</p>
          <h1>おはよう、{children[child].name}！</h1>
          <p className="hero-copy">きょうも、たのしい1日にしよう。</p>
        </div>
        <div className="child-switcher" aria-label="子どもを選ぶ">
          {(Object.keys(children) as ChildId[]).map((id) => (
            <button key={id} className={child === id ? "selected" : ""} onClick={() => setChild(id)}>
              <span className="avatar" style={{ background: children[id].color }}>{children[id].initial}</span>
              <span><strong>{children[id].name}</strong><small>{children[id].grade}</small></span>
            </button>
          ))}
        </div>
      </section>

      <section className="week-card" id="calendar" aria-label="今週の予定">
        <div className="week-heading">
          <div>
            <span className="section-kicker">夏休み 5日目</span>
            <strong>今週のリズム</strong>
          </div>
          <span className="streak">🔥 4日つづいてる！</span>
        </div>
        <div className="week-grid">
          {weekly.map((item) => (
            <div className={`day ${item.state}`} key={item.date}>
              <span>{item.day}</span><strong>{item.date}</strong>
              <i>{item.state === "done" ? "✓" : item.state === "today" ? "きょう" : item.state === "fun" ? "🎈" : "—"}</i>
            </div>
          ))}
        </div>
      </section>

      <div className="content-grid">
        <section className="tasks-section">
          <div className="section-title">
            <div><span className="title-icon">✓</span><h2>きょうやること</h2></div>
            <span>{doneIds.length} / {todayTasks.length} できた！</span>
          </div>
          <div className="progress"><i style={{ width: `${percent}%` }} /></div>
          <div className="task-list">
            {todayTasks.map((task) => {
              const done = doneIds.includes(task.id);
              return (
                <button className={`task-card ${done ? "is-done" : ""}`} key={task.id} onClick={() => toggleTask(task.id)}>
                  <span className="task-icon">{task.icon}</span>
                  <span className="task-copy"><strong>{task.title}</strong><small>{task.note}</small></span>
                  <span className={`category ${task.category}`}>{task.category}</span>
                  <span className="time">◷ {task.time}</span>
                  <span className="task-points">+{task.points}</span>
                  <span className="check">{done ? "✓" : ""}</span>
                </button>
              );
            })}
          </div>
          <button className="add-button" onClick={() => alert("次の版では、予定を自由に追加できるようにします。")}>＋ やることを追加</button>
        </section>

        <aside>
          <section className="point-card">
            <span className="point-star">★</span>
            <div><p>きょうのポイント</p><strong>{points}<small> pt</small></strong></div>
            <p>あと {Math.max(0, 50 - points)} ptで<br /><b>ごほうびシール！</b></p>
          </section>

          <section className="balance-card">
            <div className="mini-title"><span>🌈</span><strong>きょうのバランス</strong></div>
            <div className="balance-row"><span>まなび</span><i><b style={{ width: "75%" }} /></i><em>ばっちり</em></div>
            <div className="balance-row play"><span>あそび</span><i><b style={{ width: "55%" }} /></i><em>いいね</em></div>
            <div className="balance-row life"><span>せいかつ</span><i><b style={{ width: "40%" }} /></i><em>あと少し</em></div>
          </section>

          <section className="memory-card" id="memories">
            <div className="mini-title"><span>📸</span><strong>夏のおもいで</strong></div>
            <div className="memory-art"><span>🏖️</span><span>🌻</span><span>🍉</span></div>
            <p>できたことを、写真やひとことで残そう。</p>
            <button onClick={() => alert("すてき！今日の思い出を家族と話してみよう。")}>おもいでを見る →</button>
          </section>
        </aside>
      </div>
      <footer>夏休みは あと <strong>33日</strong>　・　あせらず、たのしく、ひとつずつ。</footer>
    </main>
  );
}
