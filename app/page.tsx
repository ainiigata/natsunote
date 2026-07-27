"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";

type ChildId = "child1" | "child2";
type Category = "まなび" | "あそび" | "せいかつ";
type Profile = { name: string; grade: string; color: string };
type Task = { id: string; title: string; note: string; category: Category; time: string; points: number; icon: string };
type Homework = { id: string; title: string; total: number; done: number; unit: string; deadline: string };
type Goal = { title: string; reason: string; total: number; done: number; unit: string; deadline: string };

const initialProfiles: Record<ChildId, Profile> = {
  child1: { name: "そら", grade: "4年生", color: "#5576e8" },
  child2: { name: "はな", grade: "2年生", color: "#ee778f" },
};

const regularTasks: Record<ChildId, Task[]> = {
  child1: [
    { id: "plant", title: "朝顔の観察", note: "絵と気づきを1つ", category: "まなび", time: "15分", points: 15, icon: "🌱" },
    { id: "dish", title: "食器をならべる", note: "夕ごはんの前に", category: "せいかつ", time: "5分", points: 10, icon: "🍽️" },
  ],
  child2: [
    { id: "read", title: "音読をする", note: "教科書を2回読もう", category: "まなび", time: "10分", points: 15, icon: "📖" },
    { id: "water", title: "水やりをする", note: "ベランダのお花に", category: "せいかつ", time: "5分", points: 10, icon: "💧" },
  ],
};

const initialHomework: Record<ChildId, Homework[]> = {
  child1: [
    { id: "math-print", title: "算数プリント", total: 24, done: 7, unit: "ページ", deadline: "2026-08-24" },
    { id: "book-report", title: "読書感想文", total: 4, done: 1, unit: "ステップ", deadline: "2026-08-18" },
  ],
  child2: [
    { id: "summer-drill", title: "なつのドリル", total: 32, done: 8, unit: "ページ", deadline: "2026-08-24" },
  ],
};

const initialGoals: Record<ChildId, Goal> = {
  child1: { title: "25m泳げるようになる", reason: "家族にかっこいいところを見せたい", total: 8, done: 2, unit: "回れんしゅう", deadline: "2026-08-20" },
  child2: { title: "ひとりで朝のしたくをする", reason: "おねえさんになりたい", total: 20, done: 5, unit: "日できた", deadline: "2026-08-24" },
};

const storageKey = "natsunote-v2";

function daysUntil(date: string) {
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const end = new Date(`${date}T00:00:00`);
  return Math.max(1, Math.ceil((end.getTime() - now.getTime()) / 86400000) + 1);
}

function dailyAmount(total: number, done: number, deadline: string) {
  return Math.max(0, Math.ceil((total - done) / daysUntil(deadline)));
}

function dateLabel(date: string) {
  return new Intl.DateTimeFormat("ja-JP", { month: "long", day: "numeric" }).format(new Date(`${date}T00:00:00`));
}

export default function Home() {
  const [child, setChild] = useState<ChildId>("child1");
  const [profiles, setProfiles] = useState(initialProfiles);
  const [homework, setHomework] = useState(initialHomework);
  const [goals, setGoals] = useState(initialGoals);
  const [completed, setCompleted] = useState<Record<ChildId, string[]>>({ child1: [], child2: [] });
  const [todayAmounts, setTodayAmounts] = useState<Record<ChildId, Record<string, number>>>({ child1: {}, child2: {} });
  const [ready, setReady] = useState(false);
  const [modal, setModal] = useState<"names" | "homework" | "goal" | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem(storageKey);
    if (saved) {
      try {
        const data = JSON.parse(saved);
        if (data.profiles) setProfiles(data.profiles);
        if (data.homework) setHomework(data.homework);
        if (data.goals) setGoals(data.goals);
        if (data.completed) setCompleted(data.completed);
        if (data.todayAmounts) setTodayAmounts(data.todayAmounts);
      } catch { /* 初期値を使います */ }
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (ready) localStorage.setItem(storageKey, JSON.stringify({ profiles, homework, goals, completed, todayAmounts }));
  }, [ready, profiles, homework, goals, completed, todayAmounts]);

  const currentProfile = profiles[child];
  const currentHomework = homework[child];
  const currentGoal = goals[child];
  const doneIds = completed[child] || [];
  const homeworkDoneToday = Object.values(todayAmounts[child] || {}).reduce((sum, value) => sum + value, 0);
  const points = regularTasks[child].filter((task) => doneIds.includes(task.id)).reduce((sum, task) => sum + task.points, 0)
    + Object.keys(todayAmounts[child] || {}).length * 20;
  const taskCount = regularTasks[child].length + currentHomework.length;
  const completedCount = regularTasks[child].filter((task) => doneIds.includes(task.id)).length + Object.keys(todayAmounts[child] || {}).length;
  const todayPercent = taskCount ? Math.round((completedCount / taskCount) * 100) : 0;
  const goalPercent = Math.min(100, Math.round((currentGoal.done / Math.max(1, currentGoal.total)) * 100));
  const goalDaily = dailyAmount(currentGoal.total, currentGoal.done, currentGoal.deadline);

  const homeworkSummary = useMemo(
    () => currentHomework.reduce((sum, item) => sum + (item.total - item.done), 0),
    [currentHomework]
  );

  function toggleRegular(id: string) {
    setCompleted((current) => {
      const list = current[child] || [];
      return { ...current, [child]: list.includes(id) ? list.filter((item) => item !== id) : [...list, id] };
    });
  }

  function toggleHomework(item: Homework) {
    const previous = todayAmounts[child]?.[item.id] || 0;
    if (previous) {
      setHomework((current) => ({
        ...current,
        [child]: current[child].map((entry) => entry.id === item.id ? { ...entry, done: Math.max(0, entry.done - previous) } : entry),
      }));
      setTodayAmounts((current) => {
        const next = { ...current[child] };
        delete next[item.id];
        return { ...current, [child]: next };
      });
      return;
    }
    const amount = dailyAmount(item.total, item.done, item.deadline);
    setHomework((current) => ({
      ...current,
      [child]: current[child].map((entry) => entry.id === item.id ? { ...entry, done: Math.min(entry.total, entry.done + amount) } : entry),
    }));
    setTodayAmounts((current) => ({ ...current, [child]: { ...current[child], [item.id]: amount } }));
  }

  function saveNames(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setProfiles((current) => ({
      child1: { ...current.child1, name: String(form.get("name1") || "子ども1"), grade: String(form.get("grade1") || "") },
      child2: { ...current.child2, name: String(form.get("name2") || "子ども2"), grade: String(form.get("grade2") || "") },
    }));
    setModal(null);
  }

  function addHomework(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const item: Homework = {
      id: `homework-${Date.now()}`,
      title: String(form.get("title") || "新しい宿題"),
      total: Number(form.get("total")) || 1,
      done: Number(form.get("done")) || 0,
      unit: String(form.get("unit") || "ページ"),
      deadline: String(form.get("deadline")),
    };
    setHomework((current) => ({ ...current, [child]: [...current[child], item] }));
    setModal(null);
  }

  function saveGoal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    setGoals((current) => ({
      ...current,
      [child]: {
        title: String(form.get("title") || ""),
        reason: String(form.get("reason") || ""),
        total: Number(form.get("total")) || 1,
        done: Number(form.get("done")) || 0,
        unit: String(form.get("unit") || "回"),
        deadline: String(form.get("deadline")),
      },
    }));
    setModal(null);
  }

  function updateGoal(amount: number) {
    setGoals((current) => ({
      ...current,
      [child]: { ...current[child], done: Math.min(current[child].total, Math.max(0, current[child].done + amount)) },
    }));
  }

  return (
    <main>
      <header className="topbar">
        <a className="brand" href="#today" aria-label="なつノート ホーム"><span className="sun-mark">☀</span><span>なつノート</span></a>
        <nav aria-label="メインメニュー"><a className="active" href="#today">きょう</a><a href="#plan">ぎゃく算プラン</a><a href="#homework">宿題</a></nav>
        <button className="parent-button" onClick={() => setModal("names")}><span>名前を編集</span><span aria-hidden="true">✎</span></button>
      </header>

      <section className="hero" id="today">
        <div>
          <p className="eyebrow">{new Intl.DateTimeFormat("ja-JP", { month: "long", day: "numeric", weekday: "long" }).format(new Date())}</p>
          <h1>おはよう、{currentProfile.name}！</h1>
          <p className="hero-copy">ゴールから逆算して、きょうの一歩をえらぼう。</p>
        </div>
        <div className="child-switcher" aria-label="子どもを選ぶ">
          {(Object.keys(profiles) as ChildId[]).map((id) => (
            <button key={id} className={child === id ? "selected" : ""} onClick={() => setChild(id)}>
              <span className="avatar" style={{ background: profiles[id].color }}>{profiles[id].name.slice(0, 1) || "☺"}</span>
              <span><strong>{profiles[id].name}</strong><small>{profiles[id].grade}</small></span>
            </button>
          ))}
        </div>
      </section>

      <section className="goal-card" id="plan">
        <div className="goal-top">
          <div>
            <span className="goal-label">🎯 この夏のゴール</span>
            <h2>{currentGoal.title}</h2>
            <p>「{currentGoal.reason}」</p>
          </div>
          <button className="edit-soft" onClick={() => setModal("goal")}>ゴールを編集</button>
        </div>
        <div className="goal-progress-row">
          <div className="goal-ring" style={{ "--goal": `${goalPercent * 3.6}deg` } as React.CSSProperties}><strong>{goalPercent}%</strong></div>
          <div className="goal-route">
            <div className="route-step"><span>1</span><div><small>ゴール</small><strong>{dateLabel(currentGoal.deadline)}まで</strong></div></div>
            <b>→</b>
            <div className="route-step"><span>2</span><div><small>のこり</small><strong>{Math.max(0, currentGoal.total - currentGoal.done)} {currentGoal.unit}</strong></div></div>
            <b>→</b>
            <div className="route-step emphasis"><span>3</span><div><small>1日に</small><strong>{goalDaily} {currentGoal.unit}</strong></div></div>
            <b>→</b>
            <div className="route-step today-step"><span>✓</span><div><small>きょう</small><strong>まず {goalDaily} つ</strong></div></div>
          </div>
        </div>
        <div className="goal-actions">
          <span>できた数を記録</span>
          <button onClick={() => updateGoal(-1)} aria-label="ゴールの進捗を1減らす">−</button>
          <strong>{currentGoal.done} / {currentGoal.total}</strong>
          <button onClick={() => updateGoal(1)} aria-label="ゴールの進捗を1増やす">＋</button>
        </div>
      </section>

      <div className="content-grid">
        <section className="tasks-section" id="homework">
          <div className="section-title">
            <div><span className="title-icon">✓</span><h2>きょうやること</h2></div>
            <span>{completedCount} / {taskCount} できた！</span>
          </div>
          <div className="progress"><i style={{ width: `${todayPercent}%` }} /></div>
          <div className="task-list">
            {currentHomework.map((item) => {
              const todayAmount = todayAmounts[child]?.[item.id] || 0;
              const suggested = dailyAmount(item.total, item.done, item.deadline);
              const done = Boolean(todayAmount);
              return (
                <button className={`task-card homework-task ${done ? "is-done" : ""}`} key={item.id} onClick={() => toggleHomework(item)}>
                  <span className="task-icon">📘</span>
                  <span className="task-copy"><strong>{item.title}</strong><small>{done ? `きょう ${todayAmount}${item.unit} 進んだ！` : `きょうは ${suggested}${item.unit} 進めよう`}</small></span>
                  <span className="category まなび">宿題</span>
                  <span className="deadline">{dateLabel(item.deadline)}まで</span>
                  <span className="remaining">残り<br /><b>{Math.max(0, item.total - item.done)}</b></span>
                  <span className="check">{done ? "✓" : ""}</span>
                </button>
              );
            })}
            {regularTasks[child].map((task) => {
              const done = doneIds.includes(task.id);
              return (
                <button className={`task-card ${done ? "is-done" : ""}`} key={task.id} onClick={() => toggleRegular(task.id)}>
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
          <button className="add-button" onClick={() => setModal("homework")}>＋ 宿題を追加して、1日分を自動計算</button>
        </section>

        <aside>
          <section className="point-card">
            <span className="point-star">★</span>
            <div><p>きょうのポイント</p><strong>{points}<small> pt</small></strong></div>
            <p>宿題は <b>{homeworkDoneToday}{currentHomework[0]?.unit || "こ"}</b> 進みました</p>
          </section>
          <section className="homework-overview">
            <div className="mini-title"><span>🗓️</span><strong>宿題の見通し</strong></div>
            <p className="overview-number">残り <strong>{homeworkSummary}</strong></p>
            <p>期限までの日数で割って、毎日の「ちょうどいい量」を出しています。</p>
            <div className="safe-badge">✓ このペースなら間に合うよ</div>
          </section>
          <section className="tips-card">
            <span>💡</span>
            <div><strong>逆算のコツ</strong><p>予備日を2〜3日つくると、旅行や体調不良の日もあせりません。</p></div>
          </section>
        </aside>
      </div>

      <footer>大きなゴールも、きょうの小さな一歩から。できたことを一緒によろこぼう。</footer>

      {modal && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setModal(null); }}>
          <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="modal-title">
            <button className="modal-close" onClick={() => setModal(null)} aria-label="閉じる">×</button>
            {modal === "names" && (
              <form onSubmit={saveNames}>
                <span className="form-icon">👧👦</span><h2 id="modal-title">名前と学年を編集</h2><p>ここで入力した名前は、この端末に保存されます。</p>
                <div className="form-grid two">
                  <label>1人目の名前<input name="name1" defaultValue={profiles.child1.name} required /></label>
                  <label>学年<input name="grade1" defaultValue={profiles.child1.grade} placeholder="例：4年生" /></label>
                  <label>2人目の名前<input name="name2" defaultValue={profiles.child2.name} required /></label>
                  <label>学年<input name="grade2" defaultValue={profiles.child2.grade} placeholder="例：2年生" /></label>
                </div>
                <button className="primary-action" type="submit">名前を保存</button>
              </form>
            )}
            {modal === "homework" && (
              <form onSubmit={addHomework}>
                <span className="form-icon">📚</span><h2 id="modal-title">{currentProfile.name}の宿題を追加</h2><p>全体の量と期限から、1日に進める量を自動で決めます。</p>
                <div className="form-grid two">
                  <label className="wide">宿題の名前<input name="title" placeholder="例：漢字ドリル" required autoFocus /></label>
                  <label>ぜんぶで<input name="total" type="number" min="1" defaultValue="20" required /></label>
                  <label>単位<input name="unit" defaultValue="ページ" placeholder="ページ、問、冊…" required /></label>
                  <label>もう終わった量<input name="done" type="number" min="0" defaultValue="0" /></label>
                  <label>終わらせる日<input name="deadline" type="date" defaultValue="2026-08-24" required /></label>
                </div>
                <button className="primary-action" type="submit">逆算して追加する</button>
              </form>
            )}
            {modal === "goal" && (
              <form onSubmit={saveGoal}>
                <span className="form-icon">🎯</span><h2 id="modal-title">{currentProfile.name}のゴールを決める</h2><p>「なぜやりたい？」も言葉にすると、続ける力になります。</p>
                <div className="form-grid two">
                  <label className="wide">この夏にできるようになりたいこと<input name="title" defaultValue={currentGoal.title} required autoFocus /></label>
                  <label className="wide">なぜ、やりたい？<input name="reason" defaultValue={currentGoal.reason} required /></label>
                  <label>何回できたらゴール？<input name="total" type="number" min="1" defaultValue={currentGoal.total} required /></label>
                  <label>数え方<input name="unit" defaultValue={currentGoal.unit} required /></label>
                  <label>いま、できた数<input name="done" type="number" min="0" defaultValue={currentGoal.done} /></label>
                  <label>ゴールの日<input name="deadline" type="date" defaultValue={currentGoal.deadline} required /></label>
                </div>
                <button className="primary-action" type="submit">今日まで逆算する</button>
              </form>
            )}
          </section>
        </div>
      )}
    </main>
  );
}
