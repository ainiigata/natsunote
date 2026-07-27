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
  total?: number;
  done?: number;
  unit?: string;
  deadline?: string;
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
type PlannedItem = {
  id: string;
  title: string;
  icon: string;
  kind: "homework" | "mission";
  total: number;
  done: number;
  unit: string;
  deadline: string;
};
type ProgressPoint = {
  label: string;
  amount: number;
  cumulative: number;
};
type HomeworkSummaryPoint = {
  label: string;
  percent: number;
  count: number;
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

function isPastDeadline(date: string) {
  return Boolean(date) && date < isoToday();
}

function dailyAmount(total: number, done: number, deadline: string) {
  return Math.max(0, Math.ceil((total - done) / daysUntil(deadline)));
}

function todayEntryKey(id: string) {
  return `${isoToday()}::${id}`;
}

function normalizeTodayAmounts(value: Record<ChildId, Record<string, number>>) {
  const normalizeChild = (entries: Record<string, number> = {}) =>
    Object.fromEntries(Object.entries(entries).map(([key, amount]) => [
      key.includes("::") ? key : todayEntryKey(key),
      amount,
    ]));

  return {
    child1: normalizeChild(value?.child1),
    child2: normalizeChild(value?.child2),
  };
}

function missionCompletionId(mission: Mission) {
  return mission.total && mission.deadline ? todayEntryKey(mission.id) : mission.id;
}

function storedEntryId(key: string) {
  return key.includes("::") ? key.slice(key.indexOf("::") + 2) : key;
}

function progressHistory(
  item: PlannedItem,
  amounts: Record<string, number>,
): { points: ProgressPoint[]; recent: ProgressPoint[] } {
  const records = Object.entries(amounts)
    .filter(([key]) => key.includes("::") && storedEntryId(key) === item.id)
    .map(([key, amount]) => ({
      date: key.slice(0, key.indexOf("::")),
      amount,
    }))
    .sort((a, b) => a.date.localeCompare(b.date));
  const trackedTotal = records.reduce((sum, record) => sum + record.amount, 0);
  const baseline = Math.max(0, item.done - trackedTotal);

  if (!records.length) {
    return {
      points: [
        { label: "スタート", amount: 0, cumulative: 0 },
        { label: "これまで", amount: item.done, cumulative: item.done },
      ],
      recent: [],
    };
  }

  let cumulative = baseline;
  const recordedPoints = records.map((record) => {
    cumulative = Math.min(item.done, cumulative + record.amount);
    return {
      label: new Intl.DateTimeFormat("ja-JP", { month: "numeric", day: "numeric" })
        .format(new Date(`${record.date}T00:00:00`)),
      amount: record.amount,
      cumulative,
    };
  });

  return {
    points: [
      { label: baseline > 0 ? "記録前" : "スタート", amount: baseline, cumulative: baseline },
      ...recordedPoints,
    ],
    recent: recordedPoints.slice(-4).reverse(),
  };
}

function homeworkProgressHistory(
  items: Homework[],
  amounts: Record<string, number>,
): { points: HomeworkSummaryPoint[]; recent: HomeworkSummaryPoint[] } {
  const itemIds = new Set(items.map((item) => item.id));
  const records = Object.entries(amounts)
    .filter(([key]) => key.includes("::") && itemIds.has(storedEntryId(key)))
    .map(([key, amount]) => ({
      date: key.slice(0, key.indexOf("::")),
      itemId: storedEntryId(key),
      amount,
    }))
    .sort((a, b) => a.date.localeCompare(b.date));
  const trackedByItem = new Map<string, number>();
  records.forEach((record) => {
    trackedByItem.set(record.itemId, (trackedByItem.get(record.itemId) || 0) + record.amount);
  });
  const cumulativeByItem = new Map(
    items.map((item) => [item.id, Math.max(0, item.done - (trackedByItem.get(item.id) || 0))]),
  );
  const calculatePercent = () => items.length
    ? items.reduce((sum, item) => sum + Math.min(1, (cumulativeByItem.get(item.id) || 0) / Math.max(1, item.total)), 0) / items.length * 100
    : 0;
  const currentPercent = items.length
    ? items.reduce((sum, item) => sum + Math.min(1, item.done / Math.max(1, item.total)), 0) / items.length * 100
    : 0;

  if (!records.length) {
    return {
      points: [
        { label: "スタート", percent: 0, count: 0 },
        { label: "これまで", percent: currentPercent, count: 0 },
      ],
      recent: [],
    };
  }

  const points: HomeworkSummaryPoint[] = [
    { label: calculatePercent() > 0 ? "記録前" : "スタート", percent: calculatePercent(), count: 0 },
  ];
  const recordsByDate = new Map<string, typeof records>();
  records.forEach((record) => {
    recordsByDate.set(record.date, [...(recordsByDate.get(record.date) || []), record]);
  });
  [...recordsByDate.entries()].forEach(([date, dayRecords]) => {
    dayRecords.forEach((record) => {
      const item = items.find((entry) => entry.id === record.itemId);
      if (!item) return;
      cumulativeByItem.set(
        record.itemId,
        Math.min(item.done, (cumulativeByItem.get(record.itemId) || 0) + record.amount),
      );
    });
    points.push({
      label: new Intl.DateTimeFormat("ja-JP", { month: "numeric", day: "numeric" })
        .format(new Date(`${date}T00:00:00`)),
      percent: calculatePercent(),
      count: new Set(dayRecords.map((record) => record.itemId)).size,
    });
  });

  return { points, recent: points.slice(1).slice(-4).reverse() };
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
        if (data.todayAmounts) setTodayAmounts(normalizeTodayAmounts(data.todayAmounts));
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
  const todayAmountsForChild = todayAmounts[child] || {};
  const homeworkIds = new Set(childHomework.map((item) => item.id));
  const plannedMissions: PlannedItem[] = childMissions
    .filter((mission) => Boolean(mission.total && mission.deadline))
    .map((mission) => ({
      id: mission.id,
      title: mission.title,
      icon: mission.icon,
      kind: "mission" as const,
      total: mission.total || 1,
      done: mission.done || 0,
      unit: mission.unit || "回",
      deadline: mission.deadline || isoToday(),
    }));
  const plannedItems: PlannedItem[] = [
    ...childHomework.map((item) => ({ ...item, icon: "📘", kind: "homework" as const })),
    ...plannedMissions,
  ];
  const homeworkOverallPercent = childHomework.length
    ? Math.round(childHomework.reduce(
      (sum, item) => sum + Math.min(1, item.done / Math.max(1, item.total)),
      0,
    ) / childHomework.length * 100)
    : 0;
  const homeworkFinishedCount = childHomework.filter((item) => item.done >= item.total).length;
  const homeworkHistory = homeworkProgressHistory(childHomework, todayAmountsForChild);
  const homeworkChartPoints = homeworkHistory.points.map((point, index) => ({
    ...point,
    x: 6 + (index / Math.max(1, homeworkHistory.points.length - 1)) * 88,
    y: 50 - Math.min(1, point.percent / 100) * 40,
  }));
  const homeworkLinePoints = homeworkChartPoints.map((point) => `${point.x},${point.y}`).join(" ");
  const homeworkFirstPoint = homeworkChartPoints[0];
  const homeworkCurrentPoint = homeworkChartPoints[homeworkChartPoints.length - 1];
  const homeworkAreaPath = `M ${homeworkFirstPoint.x} 50 L ${homeworkLinePoints.replaceAll(" ", " L ")} L ${homeworkCurrentPoint.x} 50 Z`;
  const completedMissionXp = childMissions.reduce((sum, mission) => {
    if (mission.total && mission.deadline) {
      const clearCount = doneIds.filter((id) => id === mission.id || storedEntryId(id) === mission.id).length;
      return sum + clearCount * mission.xp;
    }
    return sum + (doneIds.includes(mission.id) ? mission.xp : 0);
  }, 0);
  const homeworkXp = Object.keys(todayAmountsForChild)
    .filter((key) => homeworkIds.has(storedEntryId(key)))
    .length * 40;
  const xp = completedMissionXp + homeworkXp + goal.done * 5;
  const level = Math.floor(xp / 120) + 1;
  const levelXp = xp % 120;
  const taskCount = childMissions.length + childHomework.length;
  const completedCount = childMissions
    .filter((mission) => doneIds.includes(missionCompletionId(mission))).length
    + Object.keys(todayAmountsForChild)
      .filter((key) => key.startsWith(`${isoToday()}::`) && homeworkIds.has(storedEntryId(key))).length;
  const todayPercent = taskCount ? Math.round((completedCount / taskCount) * 100) : 100;
  const plannedTotal = plannedItems.reduce((sum, item) => sum + item.total, 0);
  const plannedDone = plannedItems.reduce((sum, item) => sum + item.done, 0);
  const planPercent = Math.min(100, Math.round((plannedDone / Math.max(1, plannedTotal)) * 100));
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
    { icon: "🏆", name: "計画の半分", unlocked: planPercent >= 50 },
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
          setTodayAmounts(normalizeTodayAmounts(data.todayAmounts));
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
    const completionId = missionCompletionId(mission);
    const wasDone = doneIds.includes(completionId);
    setCompleted((current) => {
      const list = current[child] || [];
      return {
        ...current,
        [child]: wasDone ? list.filter((id) => id !== completionId) : [...list, completionId],
      };
    });

    if (mission.total && mission.deadline) {
      const amountKey = todayEntryKey(mission.id);
      const previous = todayAmounts[child]?.[amountKey] || 0;
      const amount = dailyAmount(mission.total, mission.done || 0, mission.deadline);
      setMissions((current) => ({
        ...current,
        [child]: current[child].map((entry) =>
          entry.id === mission.id
            ? { ...entry, done: wasDone ? Math.max(0, (entry.done || 0) - previous) : Math.min(entry.total || 0, (entry.done || 0) + amount) }
            : entry
        ),
      }));
      setTodayAmounts((current) => {
        const next = { ...current[child] };
        if (wasDone) delete next[amountKey];
        else next[amountKey] = amount;
        return { ...current, [child]: next };
      });
    }

    if (!wasDone) {
      setCelebration({ title: "ミッションクリア！", message: `＋${mission.xp} XP ゲット！` });
    }
  }

  function toggleHomework(item: Homework) {
    const amountKey = todayEntryKey(item.id);
    const previous = todayAmounts[child]?.[amountKey] || 0;
    if (previous) {
      setHomework((current) => ({
        ...current,
        [child]: current[child].map((entry) =>
          entry.id === item.id ? { ...entry, done: Math.max(0, entry.done - previous) } : entry
        ),
      }));
      setTodayAmounts((current) => {
        const next = { ...current[child] };
        delete next[amountKey];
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
    setTodayAmounts((current) => ({ ...current, [child]: { ...current[child], [amountKey]: amount } }));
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
    const totalInput = Math.max(0, Number(form.get("total")) || 0);
    const deadlineInput = String(form.get("deadline") || "");
    const hasPlan = totalInput > 0 && Boolean(deadlineInput);
    const next: Mission = {
      id: editingMission?.id || makeId("mission"),
      title: String(form.get("title") || "新しいミッション"),
      note: String(form.get("note") || "やってみよう！"),
      category: String(form.get("category") || "まなび") as Category,
      minutes: Math.max(1, Number(form.get("minutes")) || 10),
      xp: Math.max(5, Number(form.get("xp")) || 20),
      icon: String(form.get("icon") || "🚀"),
      ...(hasPlan ? {
        total: totalInput,
        done: Math.min(totalInput, Math.max(0, Number(form.get("done")) || 0)),
        unit: String(form.get("unit") || "回"),
        deadline: deadlineInput,
      } : {}),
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
      [child]: (current[child] || []).filter((id) => id !== editingMission.id && storedEntryId(id) !== editingMission.id),
    }));
    setTodayAmounts((current) => ({
      ...current,
      [child]: Object.fromEntries(
        Object.entries(current[child] || {}).filter(([key]) => storedEntryId(key) !== editingMission.id)
      ),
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
    setTodayAmounts((current) => ({
      ...current,
      [child]: Object.fromEntries(
        Object.entries(current[child] || {}).filter(([key]) => storedEntryId(key) !== editingHomework.id)
      ),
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
      const normalizedAmounts = normalizeTodayAmounts(data.todayAmounts);
      lastRemoteState.current = JSON.stringify(data);
      setProfiles(data.profiles);
      setMissions(data.missions);
      setHomework(data.homework);
      setGoals(data.goals);
      setCompleted(data.completed);
      setTodayAmounts(normalizedAmounts);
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
          <a href="#plan">逆算プラン</a>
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
            const amount = todayAmounts[child]?.[todayEntryKey(item.id)] || 0;
            const suggested = dailyAmount(item.total, item.done, item.deadline);
            const done = Boolean(amount);
            const overdue = item.done < item.total && isPastDeadline(item.deadline);
            return (
              <article className={`mission-card homework-card ${done ? "complete" : ""}`} key={item.id}>
                <div className="mission-top">
                  <span className="mission-icon">📘</span>
                  <span className="rarity-label">宿題クエスト</span>
                  <button className="edit-quest" onClick={() => openHomework(item)} aria-label={`${item.title}を編集`}>✎</button>
                </div>
                <h3>{item.title}</h3>
                <p>{done
                  ? `きょう ${amount}${item.unit} 進んだ！`
                  : overdue
                    ? "しめきりを過ぎたよ。おうちの人と今日の作戦を決めよう。"
                    : `きょうは ${suggested}${item.unit} でOK！`
                }</p>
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
            const done = doneIds.includes(missionCompletionId(mission));
            const planned = Boolean(mission.total && mission.deadline);
            const suggested = planned ? dailyAmount(mission.total || 0, mission.done || 0, mission.deadline || isoToday()) : 0;
            return (
              <article className={`mission-card ${mission.category} ${done ? "complete" : ""}`} key={mission.id}>
                <div className="mission-top">
                  <span className="mission-icon">{mission.icon}</span>
                  <span className="rarity-label">{mission.category}</span>
                  <button className="edit-quest" onClick={() => openMission(mission)} aria-label={`${mission.title}を編集`}>✎</button>
                </div>
                <h3>{mission.title}</h3>
                <p>{mission.note}</p>
                {planned ? (
                  <div className="mini-route">
                    <span>1日 <b>{suggested}</b>{mission.unit || "回"}</span>
                    <span>残り {Math.max(0, (mission.total || 0) - (mission.done || 0))}{mission.unit || "回"}</span>
                  </div>
                ) : (
                  <div className="mission-meta"><span>⏱ {mission.minutes}分</span><span>難易度 ★★☆</span></div>
                )}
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

      <section className="planning-board" id="plan">
        <div className="plan-heading">
          <div>
            <span className="section-kicker light">REVERSE PLAN</span>
            <h2>締切から逆算した冒険ルート</h2>
            <p>宿題はぜんぶまとめて見渡せるよ。締切つきミッションは今までどおり個別に表示します。</p>
          </div>
          <div className="formula-example" aria-label="100ページを10日で進める例">
            <small>たとえば</small>
            <b>100ページ</b><i>÷</i><b>10日</b><i>=</i><strong>1日10ページ</strong>
          </div>
        </div>

        <div className="plan-list">
          {childHomework.length > 0 && (
            <article className="plan-row homework-summary-card">
              <div className="plan-summary">
                <span className="plan-icon">📚</span>
                <div>
                  <small>ALL HOMEWORK</small>
                  <h3>宿題ぜんぶの進みぐあい</h3>
                </div>
                <button onClick={() => openHomework()}>＋ 宿題を追加</button>
              </div>

              <div className="homework-overview">
                <div
                  className="homework-ring"
                  style={{ "--homework-score": `${homeworkOverallPercent * 3.6}deg` } as React.CSSProperties}
                  aria-label={`宿題全体の${homeworkOverallPercent}パーセントが終わりました`}
                >
                  <span><b>{homeworkOverallPercent}</b><small>%</small></span>
                </div>
                <div className="homework-overview-copy">
                  <small>{profile.name}の宿題ぜんぶ</small>
                  <h4>{homeworkOverallPercent >= 100 ? "ぜんぶクリア！" : `ここまで ${homeworkOverallPercent}% できた！`}</h4>
                  <p>ページやステップが混ざっても、宿題ごとの達成率を同じ重さでまとめています。</p>
                </div>
                <dl>
                  <div><dt>終わった宿題</dt><dd>{homeworkFinishedCount}<small> / {childHomework.length}こ</small></dd></div>
                  <div><dt>あとどれくらい？</dt><dd>{Math.max(0, 100 - homeworkOverallPercent)}<small>%</small></dd></div>
                </dl>
              </div>

              <div className="journey-chart homework-journey" aria-label="宿題全体のこれまでの進みぐあい">
                <div className="journey-legend"><span><i />宿題ぜんぶの実績</span><b>ゴール 100%</b></div>
                <div className="journey-canvas">
                  <svg viewBox="0 0 100 58" preserveAspectRatio="none" role="img">
                    <title>宿題全体は、これまでに{homeworkOverallPercent}パーセント終わりました</title>
                    <line className="goal-guide" x1="3" y1="10" x2="97" y2="10" vectorEffect="non-scaling-stroke" />
                    <path className="journey-area" d={homeworkAreaPath} />
                    <polyline className="journey-line" points={homeworkLinePoints} vectorEffect="non-scaling-stroke" />
                    {homeworkChartPoints.map((point, index) => (
                      <circle
                        className={index === homeworkChartPoints.length - 1 ? "current-dot" : "history-dot"}
                        cx={point.x}
                        cy={point.y}
                        r={index === homeworkChartPoints.length - 1 ? 2.2 : 1.25}
                        vectorEffect="non-scaling-stroke"
                        key={`homework-summary-point-${index}`}
                      />
                    ))}
                  </svg>
                  <span
                    className="journey-star"
                    style={{ left: `${homeworkCurrentPoint.x}%`, top: `${(homeworkCurrentPoint.y / 58) * 100}%` }}
                  >⭐</span>
                </div>
                <div className="journey-axis"><span>{homeworkHistory.points[0].label}</span><strong>いま</strong></div>
                <div className="recent-records">
                  {homeworkHistory.recent.length ? homeworkHistory.recent.map((point, index) => (
                    <span key={`homework-summary-recent-${index}`}>
                      <small>{point.label}</small><b>宿題を{point.count}こ進めた</b>
                    </span>
                  )) : (
                    <p>次の「できた！」から、宿題ぜんぶの頑張りがここに積み上がるよ。</p>
                  )}
                </div>
              </div>

              <div className="today-homework-plan">
                <h4>☀️ きょうの目安</h4>
                <div>
                  {childHomework.map((item) => (
                    <span key={`today-plan-${item.id}`}>
                      <b>{item.title}</b>
                      {item.done < item.total && isPastDeadline(item.deadline)
                        ? "作戦を相談"
                        : `${dailyAmount(item.total, item.done, item.deadline)}${item.unit}`
                      }
                    </span>
                  ))}
                </div>
              </div>

              <div className="homework-breakdown">
                <div className="breakdown-heading"><h4>宿題の内訳</h4><small>グラフは増やさず、数字で確認できます</small></div>
                {childHomework.map((item) => {
                  const itemPercent = Math.min(100, Math.round(item.done / Math.max(1, item.total) * 100));
                  return (
                    <div className="breakdown-row" key={`breakdown-${item.id}`}>
                      <span className={itemPercent >= 100 ? "done" : ""}>{itemPercent >= 100 ? "✓" : "📘"}</span>
                      <div>
                        <strong>{item.title}</strong>
                        <small className={item.done < item.total && isPastDeadline(item.deadline) ? "overdue" : ""}>
                          {item.done < item.total && isPastDeadline(item.deadline) ? "⚠ しめきりを過ぎています" : `〆 ${dateLabel(item.deadline)}`}
                        </small>
                      </div>
                      <p><b>{item.done}</b> / {item.total}{item.unit}<small>残り {Math.max(0, item.total - item.done)}{item.unit}</small></p>
                      <em>{itemPercent}%</em>
                      <button onClick={() => openHomework(item)} aria-label={`${item.title}を編集`}>✎</button>
                    </div>
                  );
                })}
              </div>
            </article>
          )}

          {plannedMissions.map((item) => {
            const remaining = Math.max(0, item.total - item.done);
            const days = daysUntil(item.deadline);
            const daily = dailyAmount(item.total, item.done, item.deadline);
            const percent = Math.min(100, Math.round((item.done / Math.max(1, item.total)) * 100));
            const history = progressHistory(item, todayAmountsForChild);
            const chartPoints = history.points.map((point, index) => ({
              ...point,
              x: 6 + (index / Math.max(1, history.points.length - 1)) * 88,
              y: 50 - Math.min(1, point.cumulative / Math.max(1, item.total)) * 40,
            }));
            const linePoints = chartPoints.map((point) => `${point.x},${point.y}`).join(" ");
            const firstPoint = chartPoints[0];
            const currentPoint = chartPoints[chartPoints.length - 1];
            const areaPath = `M ${firstPoint.x} 50 L ${linePoints.replaceAll(" ", " L ")} L ${currentPoint.x} 50 Z`;
            const source = childMissions.find((entry) => entry.id === item.id);

            return (
              <article className="plan-row" key={`mission-${item.id}`}>
                <div className="plan-summary">
                  <span className="plan-icon">{item.icon}</span>
                  <div>
                    <small>ミッション</small>
                    <h3>{item.title}</h3>
                  </div>
                  <button onClick={() => openMission(source as Mission)}>✎ 編集</button>
                </div>

                <div className="plan-equation">
                  <span>残り <b>{remaining}{item.unit}</b></span>
                  <i>÷</i>
                  <span>あと <b>{days}日</b></span>
                  <i>=</i>
                  <strong>1日 {daily}{item.unit}</strong>
                </div>

                <div className="journey-score">
                  <div>
                    <small>ここまで進んだ！</small>
                    <strong>{item.done}<span> / {item.total}{item.unit}</span></strong>
                  </div>
                  <p>のこり <b>{remaining}{item.unit}</b></p>
                  <span className="journey-percent"><b>{percent}</b><small>%</small></span>
                </div>

                <div className="journey-chart" aria-label={`${item.title}のこれまでの進みぐあい`}>
                  <div className="journey-legend"><span><i />じぶんの実績</span><b>ゴール {item.total}{item.unit}</b></div>
                  <div className="journey-canvas">
                    <svg viewBox="0 0 100 58" preserveAspectRatio="none" role="img">
                      <title>{item.title}は、これまでに{item.done}{item.unit}進みました</title>
                      <line className="goal-guide" x1="3" y1="10" x2="97" y2="10" vectorEffect="non-scaling-stroke" />
                      <path className="journey-area" d={areaPath} />
                      <polyline className="journey-line" points={linePoints} vectorEffect="non-scaling-stroke" />
                      {chartPoints.map((point, index) => (
                        <circle
                          className={index === chartPoints.length - 1 ? "current-dot" : "history-dot"}
                          cx={point.x}
                          cy={point.y}
                          r={index === chartPoints.length - 1 ? 2.2 : 1.25}
                          vectorEffect="non-scaling-stroke"
                          key={`${item.id}-point-${index}`}
                        />
                      ))}
                    </svg>
                    <span className="journey-star" style={{ left: `${currentPoint.x}%`, top: `${(currentPoint.y / 58) * 100}%` }}>⭐</span>
                  </div>
                  <div className="journey-axis"><span>{history.points[0].label}</span><strong>いま</strong></div>
                  <div className="recent-records">
                    {history.recent.length ? history.recent.map((point, index) => (
                      <span key={`${item.id}-recent-${index}`}><small>{point.label}</small><b>＋{point.amount}{item.unit}</b></span>
                    )) : (
                      <p>次の「できた！」から、ここに毎日の頑張りが増えていくよ。</p>
                    )}
                  </div>
                </div>
              </article>
            );
          })}

          {!childHomework.length && !plannedMissions.length && (
            <div className="plan-empty">
              <span>🗺️</span>
              <h3>逆算するクエストを入れてみよう！</h3>
              <p>宿題、または締切つきミッションを追加すると、ここにグラフが現れます。</p>
              <button onClick={() => openHomework()}>＋ 宿題を入れる</button>
            </div>
          )}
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
                  <div className="plan-form">
                    <div>
                      <strong>📅 締切から逆算する（任意）</strong>
                      <p>全体量と締切を入れると、1日分を自動計算してグラフにします。</p>
                    </div>
                    <label>全部で<input name="total" type="number" min="1" defaultValue={editingMission?.total || ""} placeholder="例：100" /></label>
                    <label>今できた数<input name="done" type="number" min="0" defaultValue={editingMission?.done || 0} /></label>
                    <label>数え方<input name="unit" defaultValue={editingMission?.unit || "回"} placeholder="ページ、回、冊など" /></label>
                    <label>締切<input name="deadline" type="date" defaultValue={editingMission?.deadline || ""} /></label>
                  </div>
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
