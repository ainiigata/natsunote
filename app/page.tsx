"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";

type ChildId = "child1" | "child2";
type Category = "まなび" | "あそび" | "おてつだい";
type Profile = { name: string; grade: string; color: string };
type Mission = {
  id: string;
  title: string;
  note: string;
  category: Category;
  minutes: number;
  xp: number;
  icon: string;
};
type Homework = {
  id: string;
  title: string;
  total: number;
  done: number;
  unit: string;
  deadline: string;
};
type Goal = {
  title: string;
  reason: string;
  total: number;
  done: number;
  unit: string;
  deadline: string;
};
type SharedState = {
  profiles: Record<ChildId, Profile>;
  missions: Record<ChildId, Mission[]>;
  homework: Record<ChildId, Homework[]>;
  goals: Record<ChildId, Goal>;
  completed: Record<ChildId, string[]>;
  todayAmounts: Record<ChildId, Record<string, number>>;
  visitDates: Record<ChildId, string[]>;
  claimed: Record<ChildId, string[]>;
};
type Modal = "names" | "mission" | "homework" | "goal" | "family" | null;

const profilesAtStart: Record<ChildId, Profile> = {
  child1: { name: "そら", grade: "4年生", color: "#5b5ce2" },
  child2: { name: "はな", grade: "2年生", color: "#ff6b6b" },
};

const missionsAtStart: Record<ChildId, Mission[]> = {
  child1: [
    { id: "plant", title: "朝顔の観察クエスト", note: "絵をかいて、発見を1つ書こう", category: "まなび", minutes: 15, xp: 30, icon: "🌱" },
    { id: "swim", title: "水しぶきチャレンジ", note: "けのびを3回やってみよう", category: "あそび", minutes: 20, xp: 35, icon: "🏊" },
    { id: "dish", title: "食卓ヒーロー", note: "夕ごはんの食器をならべよう", category: "おてつだい", minutes: 5, xp: 20, icon: "🍽️" },
  ],
  child2: [
    { id: "read", title: "音読の森をすすもう", note: "教科書を2回読もう", category: "まなび", minutes: 10, xp: 30, icon: "📖" },
    { id: "bubble", title: "しゃぼん玉研究隊", note: "大きなしゃぼん玉をつくろう", category: "あそび", minutes: 20, xp: 35, icon: "🫧" },
    { id: "water", title: "お花のレスキュー", note: "ベランダのお花に水をあげよう", category: "おてつだい", minutes: 5, xp: 20, icon: "💧" },
  ],
};

const homeworkAtStart: Record<ChildId, Homework[]> = {
  child1: [
    { id: "math-print", title: "算数プリント", total: 24, done: 7, unit: "ページ", deadline: "2026-08-24" },
    { id: "book-report", title: "読書感想文", total: 4, done: 1, unit: "ステップ", deadline: "2026-08-18" },
  ],
  child2: [
    { id: "summer-drill", title: "なつのドリル", total: 32, done: 8, unit: "ページ", deadline: "2026-08-24" },
  ],
};

const goalsAtStart: Record<ChildId, Goal> = {
  child1: { title: "25m泳げるようになる！", reason: "家族にかっこいいところを見せたい", total: 8, done: 2, unit: "回れんしゅう", deadline: "2026-08-20" },
  child2: { title: "ひとりで朝のしたくをする！", reason: "おねえさんになりたい", total: 20, done: 5, unit: "日できた", deadline: "2026-08-24" },
};

const storageKey = "natsu-quest-v1";
const familyCodeKey = "natsu-quest-family-code";
const missionIcons = ["🚀", "🔍", "🎨", "📚", "⚽", "🌱", "🧪", "🎵", "🧹", "🍳"];

function isoToday() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 10);
}

function daysUntil(date: string) {
  const today = new Date(`${isoToday()}T00:00:00`);
  const end = new Date(`${date}T00:00:00`);
  return Math.max(1, Math.ceil((end.getTime() - today.getTime()) / 86400000) + 1);
}

function dailyAmount(total: number, done: number, deadline: string) {
  return Math.max(0, Math.ceil((total - done) / daysUntil(deadline)));
}

function dateLabel(date: string) {
  if (!date) return "日付なし";
  return new Intl.DateTimeFormat("ja-JP", { month: "long", day: "numeric" }).format(new Date(`${date}T00:00:00`));
}

function makeId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function normalizeFamilyCode(code: string) {
  return code.toUpperCase().replace(/[^A-HJ-NP-Z2-9]/g, "");
}

function formatFamilyCode(code: string) {
  return normalizeFamilyCode(code).replace(/(.{4})(?=.)/g, "$1-");
}

export default function Home() {
  const [child, setChild] = useState<ChildId>("child1");
  const [profiles, setProfiles] = useState(profilesAtStart);
  const [missions, setMissions] = useState(missionsAtStart);
  const [homework, setHomework] = useState(homeworkAtStart);
  const [goals, setGoals] = useState(goalsAtStart);
  const [completed, setCompleted] = useState<Record<ChildId, string[]>>({ child1: [], child2: [] });
  const [todayAmounts, setTodayAmounts] = useState<Record<ChildId, Record<string, number>>>({ child1: {}, child2: {} });
  const [visitDates, setVisitDates] = useState<Record<ChildId, string[]>>({ child1: [], child2: [] });
  const [claimed, setClaimed] = useState<Record<ChildId, string[]>>({ child1: [], child2: [] });
  const [ready, setReady] = useState(false);
  const [modal, setModal] = useState<Modal>(null);
  const [editingMission, setEditingMission] = useState<Mission | null>(null);
  const [editingHomework, setEditingHomework] = useState<Homework | null>(null);
  const [celebration, setCelebration] = useState<{ title: string; message: string } | null>(null);
  const [familyCode, setFamilyCode] = useState("");
  const [familyReady, setFamilyReady] = useState(false);
  const [syncStatus, setSyncStatus] = useState<"local" | "loading" | "synced" | "saving" | "error">("local");
  const [familyError, setFamilyError] = useState("");
  const lastRemoteState = useRef("");

  useEffect(() => {
    const saved = localStorage.getItem(storageKey);
    if (saved) {
      try {
        const data = JSON.parse(saved);
        if (data.profiles) setProfiles(data.profiles);
        if (data.missions) setMissions(data.missions);
        if (data.homework) setHomework(data.homework);
        if (data.goals) setGoals(data.goals);
        if (data.completed) setCompleted(data.completed);
        if (data.todayAmounts) setTodayAmounts(data.todayAmounts);
        if (data.visitDates) setVisitDates(data.visitDates);
        if (data.claimed) setClaimed(data.claimed);
      } catch {
        // 壊れた保存データは使わず、安全な初期データで始めます。
      }
    }
    const savedFamilyCode = localStorage.getItem(familyCodeKey);
    if (savedFamilyCode) setFamilyCode(normalizeFamilyCode(savedFamilyCode));
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    const today = isoToday();
    setVisitDates((current) => {
      if (current[child]?.includes(today)) return current;
      return { ...current, [child]: [...(current[child] || []), today].slice(-60) };
    });
  }, [ready, child]);

  useEffect(() => {
    if (!ready) return;
    localStorage.setItem(storageKey, JSON.stringify({
      profiles,
      missions,
      homework,
      goals,
      completed,
      todayAmounts,
      visitDates,
      claimed,
    }));
  }, [ready, profiles, missions, homework, goals, completed, todayAmounts, visitDates, claimed]);

  const profile = profiles[child];
  const childMissions = missions[child] || [];
  const childHomework = homework[child] || [];
  const goal = goals[child];
  const doneIds = completed[child] || [];
  const completedMissionXp = childMissions
    .filter((mission) => doneIds.includes(mission.id))
    .reduce((sum, mission) => sum + mission.xp, 0);
  const homeworkXp = Object.keys(todayAmounts[child] || {}).length * 40;
  const xp = completedMissionXp + homeworkXp + goal.done * 5;
  const level = Math.floor(xp / 120) + 1;
  const levelXp = xp % 120;
  const taskCount = childMissions.length + childHomework.length;
  const completedCount = childMissions.filter((mission) => doneIds.includes(mission.id)).length
    + Object.keys(todayAmounts[child] || {}).length;
  const todayPercent = taskCount ? Math.round((completedCount / taskCount) * 100) : 100;
  const goalPercent = Math.min(100, Math.round((goal.done / Math.max(1, goal.total)) * 100));
  const goalDaily = dailyAmount(goal.total, goal.done, goal.deadline);
  const homeworkLeft = useMemo(
    () => childHomework.reduce((sum, item) => sum + Math.max(0, item.total - item.done), 0),
    [childHomework],
  );
  const streak = useMemo(() => {
    const dates = new Set(visitDates[child] || []);
    let count = 0;
    const cursor = new Date(`${isoToday()}T00:00:00`);
    while (dates.has(cursor.toISOString().slice(0, 10))) {
      count += 1;
      cursor.setDate(cursor.getDate() - 1);
    }
    return Math.max(1, count);
  }, [visitDates, child]);
  const todayClaimed = (claimed[child] || []).includes(isoToday());
  const unlockedBadges = [
    { icon: "🌟", name: "はじめの一歩", unlocked: completedCount >= 1 },
    { icon: "🔥", name: "3つクリア", unlocked: completedCount >= 3 },
    { icon: "🏆", name: "ゴール半分", unlocked: goalPercent >= 50 },
  ];
  const sharedState = useMemo<SharedState>(() => ({
    profiles,
    missions,
    homework,
    goals,
    completed,
    todayAmounts,
    visitDates,
    claimed,
  }), [profiles, missions, homework, goals, completed, todayAmounts, visitDates, claimed]);

  useEffect(() => {
    if (!ready || !familyCode) {
      setFamilyReady(false);
      setSyncStatus("local");
      return;
    }

    setSyncStatus("loading");
    let active = true;
    let unsubscribe = () => {};
    import("./firebase-family").then(({ subscribeFamily }) => {
      if (!active) return;
      unsubscribe = subscribeFamily<SharedState>(
        familyCode,
        (data) => {
          lastRemoteState.current = JSON.stringify(data);
          setProfiles(data.profiles);
          setMissions(data.missions);
          setHomework(data.homework);
          setGoals(data.goals);
          setCompleted(data.completed);
          setTodayAmounts(data.todayAmounts);
          setVisitDates(data.visitDates);
          setClaimed(data.claimed);
          setFamilyReady(true);
          setFamilyError("");
          setSyncStatus("synced");
        },
        (message) => {
          setFamilyError(message);
          setSyncStatus("error");
        },
      );
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [ready, familyCode]);

  useEffect(() => {
    if (!ready || !familyCode || !familyReady) return;
    const serialized = JSON.stringify(sharedState);
    if (serialized === lastRemoteState.current) return;

    setSyncStatus("saving");
    const timer = window.setTimeout(async () => {
      try {
        const { saveFamily } = await import("./firebase-family");
        await saveFamily(familyCode, sharedState);
        lastRemoteState.current = serialized;
        setFamilyError("");
        setSyncStatus("synced");
      } catch {
        setFamilyError("保存できませんでした。通信状態を確認してください。");
        setSyncStatus("error");
      }
    }, 700);
    return () => window.clearTimeout(timer);
  }, [ready, familyCode, familyReady, sharedState]);

  function toggleMission(mission: Mission) {
    const wasDone = doneIds.includes(mission.id);
    setCompleted((current) => {
      const list = current[child] || [];
      return {
        ...current,
        [child]: wasDone ? list.filter((id) => id !== mission.id) : [...list, mission.id],
      };
    });
    if (!wasDone) {
      setCelebration({ title: "ミッションクリア！", message: `＋${mission.xp} XP ゲット！` });
    }
  }

  function toggleHomework(item: Homework) {
    const previous = todayAmounts[child]?.[item.id] || 0;
    if (previous) {
      setHomework((current) => ({
        ...current,
        [child]: current[child].map((entry) =>
          entry.id === item.id ? { ...entry, done: Math.max(0, entry.done - previous) } : entry
        ),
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
      [child]: current[child].map((entry) =>
        entry.id === item.id ? { ...entry, done: Math.min(entry.total, entry.done + amount) } : entry
      ),
    }));
    setTodayAmounts((current) => ({ ...current, [child]: { ...current[child], [item.id]: amount } }));
    setCelebration({ title: "宿題クエスト完了！", message: "きょうの分をクリアして ＋40 XP！" });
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

  function saveMission(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const next: Mission = {
      id: editingMission?.id || makeId("mission"),
      title: String(form.get("title") || "新しいミッション"),
      note: String(form.get("note") || "やってみよう！"),
      category: String(form.get("category") || "まなび") as Category,
      minutes: Math.max(1, Number(form.get("minutes")) || 10),
      xp: Math.max(5, Number(form.get("xp")) || 20),
      icon: String(form.get("icon") || "🚀"),
    };
    setMissions((current) => ({
      ...current,
      [child]: editingMission
        ? current[child].map((item) => item.id === editingMission.id ? next : item)
        : [...current[child], next],
    }));
    setEditingMission(null);
    setModal(null);
  }

  function removeMission() {
    if (!editingMission || !window.confirm(`「${editingMission.title}」を消しますか？`)) return;
    setMissions((current) => ({
      ...current,
      [child]: current[child].filter((item) => item.id !== editingMission.id),
    }));
    setCompleted((current) => ({
      ...current,
      [child]: (current[child] || []).filter((id) => id !== editingMission.id),
    }));
    setEditingMission(null);
    setModal(null);
  }

  function saveHomework(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const total = Math.max(1, Number(form.get("total")) || 1);
    const next: Homework = {
      id: editingHomework?.id || makeId("homework"),
      title: String(form.get("title") || "新しい宿題"),
      total,
      done: Math.min(total, Math.max(0, Number(form.get("done")) || 0)),
      unit: String(form.get("unit") || "ページ"),
      deadline: String(form.get("deadline") || isoToday()),
    };
    setHomework((current) => ({
      ...current,
      [child]: editingHomework
        ? current[child].map((item) => item.id === editingHomework.id ? next : item)
        : [...current[child], next],
    }));
    setEditingHomework(null);
    setModal(null);
  }

  function removeHomework() {
    if (!editingHomework || !window.confirm(`「${editingHomework.title}」を消しますか？`)) return;
    setHomework((current) => ({
      ...current,
      [child]: current[child].filter((item) => item.id !== editingHomework.id),
    }));
    setEditingHomework(null);
    setModal(null);
  }

  function saveGoal(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const total = Math.max(1, Number(form.get("total")) || 1);
    setGoals((current) => ({
      ...current,
      [child]: {
        title: String(form.get("title") || "この夏のゴール"),
        reason: String(form.get("reason") || "できたらうれしいから"),
        total,
        done: Math.min(total, Math.max(0, Number(form.get("done")) || 0)),
        unit: String(form.get("unit") || "回"),
        deadline: String(form.get("deadline") || isoToday()),
      },
    }));
    setModal(null);
  }

  function openMission(mission: Mission | null = null) {
    setEditingMission(mission);
    setModal("mission");
  }

  function openHomework(item: Homework | null = null) {
    setEditingHomework(item);
    setModal("homework");
  }

  function updateGoal(amount: number) {
    setGoals((current) => ({
      ...current,
      [child]: {
        ...current[child],
        done: Math.min(current[child].total, Math.max(0, current[child].done + amount)),
      },
    }));
  }

  function claimTreasure() {
    if (todayPercent < 100 || todayClaimed) return;
    setClaimed((current) => ({ ...current, [child]: [...(current[child] || []), isoToday()] }));
    setCelebration({ title: "宝箱オープン！", message: "きょうの冒険、ぜんぶクリア！ キラキラバッジをゲット！" });
  }

  async function makeFamily() {
    setFamilyError("");
    setSyncStatus("saving");
    try {
      const { createFamily } = await import("./firebase-family");
      const code = await createFamily(sharedState);
      lastRemoteState.current = JSON.stringify(sharedState);
      localStorage.setItem(familyCodeKey, code);
      setFamilyCode(code);
      setFamilyReady(true);
      setSyncStatus("synced");
    } catch {
      setFamilyError("家族スペースを作れませんでした。通信状態を確認してください。");
      setSyncStatus("error");
    }
  }

  async function joinFamily(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const code = normalizeFamilyCode(String(form.get("familyCode") || ""));
    setFamilyError("");
    setSyncStatus("loading");
    try {
      const { loadFamily } = await import("./firebase-family");
      const data = await loadFamily<SharedState>(code);
      lastRemoteState.current = JSON.stringify(data);
      setProfiles(data.profiles);
      setMissions(data.missions);
      setHomework(data.homework);
      setGoals(data.goals);
      setCompleted(data.completed);
      setTodayAmounts(data.todayAmounts);
      setVisitDates(data.visitDates);
      setClaimed(data.claimed);
      localStorage.setItem(familyCodeKey, code);
      setFamilyCode(code);
      setFamilyReady(true);
      setSyncStatus("synced");
    } catch (error) {
      setFamilyError(error instanceof Error ? error.message : "家族スペースに参加できませんでした。");
      setSyncStatus("error");
    }
  }

  function leaveFamily() {
    localStorage.removeItem(familyCodeKey);
    setFamilyCode("");
    setFamilyReady(false);
    setFamilyError("");
    setSyncStatus("local");
  }

  async function copyFamilyCode() {
    try {
      await navigator.clipboard.writeText(formatFamilyCode(familyCode));
      setCelebration({ title: "家族コードをコピー！", message: "家族の端末で入力すると、同じ冒険を共有できます。" });
    } catch {
      setFamilyError("コピーできませんでした。コードを長押ししてコピーしてください。");
    }
  }

  const dateText = new Intl.DateTimeFormat("ja-JP", {
    month: "long",
    day: "numeric",
    weekday: "long",
  }).format(new Date());

  return (
    <main className="quest-app">
      <header className="quest-header">
        <a className="quest-brand" href="#top" aria-label="なつクエ ホーム">
          <span className="brand-badge">★</span>
          <span><b>NATSU QUEST</b><small>なつクエ</small></span>
        </a>
        <nav aria-label="メインメニュー">
          <a href="#missions">ミッション</a>
          <a href="#goal">ゴールマップ</a>
          <a href="#collection">コレクション</a>
        </nav>
        <div className="header-stats">
          <button className={`family-chip ${familyCode ? "connected" : ""}`} onClick={() => setModal("family")}>
            {syncStatus === "saving" || syncStatus === "loading" ? "☁️ 同期中…" : familyCode ? "☁️ 家族と共有中" : "☁️ 家族で共有"}
          </button>
          <span className="streak-chip">🔥 {streak}日れんぞく</span>
          <button className="settings-button" onClick={() => setModal("names")} aria-label="名前と学年を編集">⚙️</button>
        </div>
      </header>

      <section className="adventure-hero" id="top">
        <img src="/natsu-quest-hero.png" alt="青いマスコットと、夏休みの冒険島" />
        <div className="hero-shade" />
        <div className="hero-content">
          <span className="date-pill">☀️ {dateText}</span>
          <p className="welcome-label">きょうの冒険が はじまるよ！</p>
          <h1>{profile.name}、<br /><em>どのクエストにする？</em></h1>
          <p>小さな一歩が、夏の大ぼうけんになる。</p>
          <a className="start-button" href="#missions"><span>冒険へ出発！</span><b>→</b></a>
        </div>
        <div className="profile-switcher" aria-label="冒険者を選ぶ">
          {(Object.keys(profiles) as ChildId[]).map((id) => (
            <button key={id} className={child === id ? "selected" : ""} onClick={() => setChild(id)}>
              <span className="profile-face" style={{ background: profiles[id].color }}>{profiles[id].name.slice(0, 1) || "☺"}</span>
              <span><strong>{profiles[id].name}</strong><small>{profiles[id].grade}</small></span>
              {child === id && <b>プレイ中</b>}
            </button>
          ))}
        </div>
      </section>

      <section className="level-deck" aria-label="レベルと今日の進みぐあい">
        <div className="level-orb"><small>LEVEL</small><strong>{level}</strong></div>
        <div className="level-info">
          <div><strong>冒険者 {profile.name}</strong><span>{xp} XP</span></div>
          <div className="xp-track"><i style={{ width: `${(levelXp / 120) * 100}%` }} /></div>
          <small>つぎのレベルまで あと {120 - levelXp} XP</small>
        </div>
        <div className="today-score">
          <div className="score-ring" style={{ "--score": `${todayPercent * 3.6}deg` } as React.CSSProperties}>
            <span>{todayPercent}<small>%</small></span>
          </div>
          <p><strong>きょうの達成度</strong><small>{completedCount} / {taskCount} クエスト</small></p>
        </div>
      </section>

      <section className="quest-section" id="missions">
        <div className="section-heading">
          <div>
            <span className="section-kicker">TODAY&apos;S QUEST</span>
            <h2>きょうのミッション</h2>
            <p>「できた！」を押すと経験値がたまるよ。</p>
          </div>
          <div className="quest-add-actions">
            <button className="add-homework" onClick={() => openHomework()}>＋ 宿題を入れる</button>
            <button className="add-quest" onClick={() => openMission()}>＋ ミッションをつくる</button>
          </div>
        </div>

        <div className="mission-grid">
          {childHomework.map((item) => {
            const amount = todayAmounts[child]?.[item.id] || 0;
            const suggested = dailyAmount(item.total, item.done, item.deadline);
            const done = Boolean(amount);
            return (
              <article className={`mission-card homework-card ${done ? "complete" : ""}`} key={item.id}>
                <div className="mission-top">
                  <span className="mission-icon">📘</span>
                  <span className="rarity-label">宿題クエスト</span>
                  <button className="edit-quest" onClick={() => openHomework(item)} aria-label={`${item.title}を編集`}>✎</button>
                </div>
                <h3>{item.title}</h3>
                <p>{done ? `きょう ${amount}${item.unit} 進んだ！` : `きょうは ${suggested}${item.unit} でOK！`}</p>
                <div className="mini-route">
                  <span>残り <b>{Math.max(0, item.total - item.done)}</b>{item.unit}</span>
                  <span>〆 {dateLabel(item.deadline)}</span>
                </div>
                <div className="mission-footer">
                  <span className="xp-reward">⚡ 40 XP</span>
                  <button className="clear-button" onClick={() => toggleHomework(item)}>{done ? "クリア！ ✓" : "できた！"}</button>
                </div>
              </article>
            );
          })}

          {childMissions.map((mission) => {
            const done = doneIds.includes(mission.id);
            return (
              <article className={`mission-card ${mission.category} ${done ? "complete" : ""}`} key={mission.id}>
                <div className="mission-top">
                  <span className="mission-icon">{mission.icon}</span>
                  <span className="rarity-label">{mission.category}</span>
                  <button className="edit-quest" onClick={() => openMission(mission)} aria-label={`${mission.title}を編集`}>✎</button>
                </div>
                <h3>{mission.title}</h3>
                <p>{mission.note}</p>
                <div className="mission-meta"><span>⏱ {mission.minutes}分</span><span>難易度 ★★☆</span></div>
                <div className="mission-footer">
                  <span className="xp-reward">⚡ {mission.xp} XP</span>
                  <button className="clear-button" onClick={() => toggleMission(mission)}>{done ? "クリア！ ✓" : "できた！"}</button>
                </div>
              </article>
            );
          })}

          <button className="new-card" onClick={() => openMission()}>
            <span>＋</span><strong>新しいミッション</strong><small>やりたいことを自由につくろう</small>
          </button>
        </div>
      </section>

      <section className="goal-map" id="goal">
        <div className="map-copy">
          <span className="section-kicker light">GOAL MAP</span>
          <h2>ゴールから逆算すると、<br />今日の一歩が見えてくる。</h2>
          <div className="goal-title-row">
            <div><small>🏆 この夏のゴール</small><strong>{goal.title}</strong><p>「{goal.reason}」</p></div>
            <button onClick={() => setModal("goal")}>✎ 編集</button>
          </div>
        </div>
        <div className="route-map">
          <div className="route-line"><i style={{ width: `${goalPercent}%` }} /></div>
          <div className="route-point start"><span>🚩</span><small>スタート</small><strong>{goal.done} {goal.unit}</strong></div>
          <div className="route-point today"><span>⭐</span><small>きょう</small><strong>{goalDaily} {goal.unit}</strong></div>
          <div className="route-point finish"><span>🏆</span><small>{dateLabel(goal.deadline)}</small><strong>ゴール！</strong></div>
          <div className="goal-counter">
            <button onClick={() => updateGoal(-1)} aria-label="進みぐあいを1減らす">−</button>
            <span><b>{goal.done}</b> / {goal.total}</span>
            <button onClick={() => updateGoal(1)} aria-label="進みぐあいを1増やす">＋</button>
          </div>
        </div>
      </section>

      <section className="reward-zone" id="collection">
        <div className="treasure-card">
          <img src="/treasure-reward.png" alt="マスコットと星があふれる宝箱" />
          <div>
            <span className="section-kicker">DAILY TREASURE</span>
            <h2>{todayClaimed ? "きょうの宝物、ゲット！" : todayPercent >= 100 ? "宝箱を開けられるよ！" : "ぜんぶクリアで宝箱！"}</h2>
            <p>{todayClaimed ? "明日も新しい宝物が待っているよ。" : `あと ${Math.max(0, taskCount - completedCount)} クエストでアンロック！`}</p>
            <button disabled={todayPercent < 100 || todayClaimed} onClick={claimTreasure}>
              {todayClaimed ? "ゲットずみ ✓" : "宝箱をあける"}
            </button>
          </div>
        </div>
        <div className="collection-card">
          <div className="collection-title"><span>🎖️</span><div><small>MY COLLECTION</small><h2>ぼうけんバッジ</h2></div></div>
          <div className="badge-grid">
            {unlockedBadges.map((badge) => (
              <div className={badge.unlocked ? "badge unlocked" : "badge"} key={badge.name}>
                <span>{badge.unlocked ? badge.icon : "?"}</span>
                <small>{badge.name}</small>
              </div>
            ))}
          </div>
          <p className="collection-hint">ミッションやゴールを達成すると、バッジが増えるよ！</p>
        </div>
      </section>

      <section className="parent-note">
        <div><span>💡</span><p><strong>おうちの方へ</strong> 家族コードを設定すると、名前・宿題・目標・達成状況を家族の端末間で暗号化して共有できます。</p></div>
        <button onClick={() => setModal("family")}>{familyCode ? "共有設定" : "家族で共有"}</button>
        <button onClick={() => setModal("names")}>プロフィール設定</button>
        <span>宿題の残り：<b>{homeworkLeft}</b></span>
      </section>

      <footer><b>NATSU QUEST</b><p>最高の夏休みは、きょうの小さな冒険から。</p></footer>

      {modal && (
        <div className="modal-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.currentTarget === event.target) setModal(null);
        }}>
          <section className="quest-modal" role="dialog" aria-modal="true" aria-label="設定画面">
            <button className="modal-close" onClick={() => setModal(null)} aria-label="閉じる">×</button>

            {modal === "names" && (
              <form onSubmit={saveNames}>
                <span className="modal-symbol">🧭</span><h2>冒険者プロフィール</h2><p>お名前と学年を自由に変えられます。</p>
                {(Object.keys(profiles) as ChildId[]).map((id, index) => (
                  <div className="profile-form" key={id}>
                    <strong>冒険者 {index + 1}</strong>
                    <label>お名前<input name={`name${index + 1}`} defaultValue={profiles[id].name} required /></label>
                    <label>学年<input name={`grade${index + 1}`} defaultValue={profiles[id].grade} required /></label>
                  </div>
                ))}
                <button className="modal-primary">保存する</button>
              </form>
            )}

            {modal === "mission" && (
              <form onSubmit={saveMission}>
                <span className="modal-symbol">🚀</span><h2>{editingMission ? "ミッションを編集" : "ミッションをつくる"}</h2>
                <p>やってみたいことを、自分だけのクエストにしよう！</p>
                <div className="form-grid">
                  <label className="wide">ミッション名<input name="title" defaultValue={editingMission?.title} placeholder="例：虫を3匹見つける" required /></label>
                  <label className="wide">くわしい説明<input name="note" defaultValue={editingMission?.note} placeholder="何をしたらクリア？" required /></label>
                  <label>しゅるい<select name="category" defaultValue={editingMission?.category || "まなび"}><option>まなび</option><option>あそび</option><option>おてつだい</option></select></label>
                  <label>アイコン<select name="icon" defaultValue={editingMission?.icon || "🚀"}>{missionIcons.map((icon) => <option key={icon}>{icon}</option>)}</select></label>
                  <label>じかん（分）<input name="minutes" type="number" min="1" defaultValue={editingMission?.minutes || 10} required /></label>
                  <label>経験値 XP<input name="xp" type="number" min="5" step="5" defaultValue={editingMission?.xp || 20} required /></label>
                </div>
                <div className="modal-actions">
                  {editingMission && <button type="button" className="danger-button" onClick={removeMission}>このミッションを消す</button>}
                  <button className="modal-primary">{editingMission ? "変更を保存" : "ミッション追加！"}</button>
                </div>
              </form>
            )}

            {modal === "homework" && (
              <form onSubmit={saveHomework}>
                <span className="modal-symbol">📘</span><h2>{editingHomework ? "宿題を編集" : "宿題クエストを追加"}</h2>
                <p>締切と全体量から、1日に進める量を自動で計算します。</p>
                <div className="form-grid">
                  <label className="wide">宿題の名前<input name="title" defaultValue={editingHomework?.title} required /></label>
                  <label>全部で<input name="total" type="number" min="1" defaultValue={editingHomework?.total || 10} required /></label>
                  <label>今できた数<input name="done" type="number" min="0" defaultValue={editingHomework?.done || 0} required /></label>
                  <label>数え方<input name="unit" defaultValue={editingHomework?.unit || "ページ"} required /></label>
                  <label>締切<input name="deadline" type="date" defaultValue={editingHomework?.deadline || "2026-08-24"} required /></label>
                </div>
                <div className="modal-actions">
                  {editingHomework && <button type="button" className="danger-button" onClick={removeHomework}>この宿題を消す</button>}
                  <button className="modal-primary">{editingHomework ? "変更を保存" : "宿題を追加"}</button>
                </div>
              </form>
            )}

            {modal === "goal" && (
              <form onSubmit={saveGoal}>
                <span className="modal-symbol">🏆</span><h2>この夏のゴール</h2>
                <p>ゴール・残り・締切を入れると、今日の一歩に逆算します。</p>
                <div className="form-grid">
                  <label className="wide">できるようになりたいこと<input name="title" defaultValue={goal.title} required /></label>
                  <label className="wide">なぜやりたい？<input name="reason" defaultValue={goal.reason} required /></label>
                  <label>全部で何回？<input name="total" type="number" min="1" defaultValue={goal.total} required /></label>
                  <label>今できた数<input name="done" type="number" min="0" defaultValue={goal.done} required /></label>
                  <label>数え方<input name="unit" defaultValue={goal.unit} required /></label>
                  <label>ゴールの日<input name="deadline" type="date" defaultValue={goal.deadline} required /></label>
                </div>
                <button className="modal-primary">ゴールを決める！</button>
              </form>
            )}

            {modal === "family" && (
              <div className="family-modal">
                <span className="modal-symbol">🏠</span>
                <h2>家族で冒険を共有</h2>
                {familyCode ? (
                  <>
                    <p>この家族コードを、共有したい端末の「なつクエ」で入力してください。</p>
                    <div className="family-code-box">
                      <small>家族コード</small>
                      <strong>{formatFamilyCode(familyCode)}</strong>
                      <button onClick={copyFamilyCode}>コードをコピー</button>
                    </div>
                    <div className={`sync-message ${syncStatus}`}>
                      <span>{syncStatus === "error" ? "!" : "✓"}</span>
                      <p><strong>{syncStatus === "saving" ? "保存中です" : syncStatus === "error" ? "同期エラー" : "家族と同期しています"}</strong><small>{familyError || "変更は家族の端末へ自動で届きます。"}</small></p>
                    </div>
                    <p className="family-caution">🔑 家族コードは家の鍵と同じです。家族以外には教えないでください。</p>
                    <button className="leave-family" onClick={leaveFamily}>この端末の共有を解除</button>
                  </>
                ) : (
                  <>
                    <p>最初の端末で家族スペースを作り、ほかの端末は発行されたコードで参加します。</p>
                    <button className="create-family-button" onClick={makeFamily} disabled={syncStatus === "saving"}>
                      <span>✨</span><strong>新しい家族スペースを作る</strong><small>今のミッションと進みぐあいを共有</small>
                    </button>
                    <div className="family-divider"><span>または</span></div>
                    <form onSubmit={joinFamily}>
                      <label className="family-code-input">家族からもらったコード
                        <input name="familyCode" placeholder="ABCD-EFGH-…" autoCapitalize="characters" required />
                      </label>
                      <button className="modal-primary" disabled={syncStatus === "loading"}>家族の冒険に参加する</button>
                    </form>
                    {familyError && <p className="family-error">⚠️ {familyError}</p>}
                    <p className="family-caution">🔒 データは暗号化して保存されます。コードを知らない人は内容を読めません。</p>
                  </>
                )}
              </div>
            )}
          </section>
        </div>
      )}

      {celebration && (
        <div className="celebration" role="dialog" aria-modal="true" aria-label="ミッション達成">
          <div className="confetti" aria-hidden="true">{Array.from({ length: 18 }).map((_, index) => <i key={index} />)}</div>
          <div className="celebration-card">
            <span className="celebration-star">★</span>
            <p>QUEST COMPLETE</p>
            <h2>{celebration.title}</h2>
            <strong>{celebration.message}</strong>
            <button onClick={() => setCelebration(null)}>やったー！</button>
          </div>
        </div>
      )}
    </main>
  );
}
