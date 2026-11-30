import React, { useEffect, useState } from "react";
import API from "../../api";
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, PieChart, Pie, Cell,
  LineChart, Line, Legend, CartesianGrid,
} from "recharts";
import { BarChart3, Users, PieChart as PieIcon, TrendingUp, Trophy, School } from "lucide-react";
import { Screen, PageHeader, Panel, MetricStrip, EmptyState } from "../../components/dashboard/DashboardKit";

/* Grade slices: status tokens first, then neutral shades. */
const COLORS = ["var(--success)", "var(--info)", "var(--warning)", "var(--destructive)", "var(--primary)", "var(--text-muted)"];
const chartTick = { fontSize: 11, fill: "var(--text-muted)" };
const tooltipStyle = { background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12, color: "var(--text)" };

const TA_CSS = `
.ta-top { list-style: none; margin: 0; padding: 0; }
.ta-top li { display: grid; grid-template-columns: 28px minmax(0, 1fr) auto; align-items: center; gap: 12px; padding: 10px 0; border-bottom: 1px solid var(--border); }
.ta-top li:last-child { border-bottom: 0; }
.ta-rank { width: 26px; height: 26px; border-radius: 50%; display: grid; place-items: center; font-size: 12px; font-weight: 600; background: var(--hover); color: var(--text-secondary); }
.ta-name { font-size: 13.5px; font-weight: 500; color: var(--text); }
.ta-class { font-size: 12px; color: var(--text-muted); margin-top: 1px; }
.ta-score { font-size: 14px; font-weight: 600; color: var(--success); font-variant-numeric: tabular-nums; }
`;

export default function TeacherAnalytics() {
  const [data, setData] = useState([]);
  const [grades, setGrades] = useState([]);
  const [trend, setTrend] = useState([]);
  const [topStudents, setTopStudents] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchData = async () => {
    try {
      const res = await API.get("/analytics/teacher");
      const d = res.data || {};
      setData(d.classPerformance || []);
      setGrades(d.gradeDistribution || []);
      setTrend(d.assessmentTrend || []);
      setTopStudents(d.topStudents || []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
    const interval = setInterval(fetchData, 5000); // live refresh
    return () => clearInterval(interval);
  }, []);

  const classAvg = data.length ? data.reduce((a, c) => a + Number(c.average || 0), 0) / data.length : null;
  const best = data.reduce((b, c) => (b == null || Number(c.average) > Number(b.average) ? c : b), null);
  const totalGraded = grades.reduce((a, g) => a + Number(g.value || 0), 0);
  const fmt = (v) => (v == null || Number.isNaN(Number(v)) ? "—" : Number(v).toFixed(1).replace(/\.0$/, ""));

  const empty = (label) => <EmptyState Icon={BarChart3} title={loading ? "Loading…" : `No ${label} yet`} hint={loading ? undefined : "This fills in once marks are recorded."} />;

  return (
    <Screen>
      <style>{TA_CSS}</style>
      <PageHeader title="Analytics" desc="Performance across your classes. Updates every few seconds." Icon={BarChart3} />

      <MetricStrip
        items={[
          { label: "Classes", value: data.length, Icon: School, foot: "With recorded marks" },
          { label: "Average score", value: classAvg == null ? "—" : fmt(classAvg), suffix: classAvg == null ? undefined : "%", Icon: TrendingUp, foot: "Across your classes" },
          { label: "Strongest class", value: best ? best.class : "—", Icon: Trophy, foot: best ? `${fmt(best.average)}% average` : "No data" },
          { label: "Graded scripts", value: totalGraded, Icon: Users, foot: "In the grade distribution" },
        ]}
      />

      <div className="dc-grid dc-grid-main">
        <Panel title="Class performance" desc="Average score per class" Icon={BarChart3}>
          {data.length ? (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={data} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="class" tick={chartTick} axisLine={false} tickLine={false} />
                <YAxis tick={chartTick} axisLine={false} tickLine={false} width={40} />
                <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--hover)" }} formatter={(v) => [`${fmt(v)}%`, "Average"]} />
                <Bar dataKey="average" fill="var(--primary-solid)" radius={[6, 6, 0, 0]} maxBarSize={48} />
              </BarChart>
            </ResponsiveContainer>
          ) : empty("class results")}
        </Panel>

        <Panel title="Grade distribution" desc="Scripts per grade" Icon={PieIcon} style={{ alignSelf: "start" }}>
          {grades.length ? (
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie data={grades} dataKey="value" nameKey="grade" innerRadius={62} outerRadius={104} paddingAngle={2} stroke="var(--card)">
                  {grades.map((_, index) => <Cell key={index} fill={COLORS[index % COLORS.length]} />)}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
                <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12, color: "var(--text-secondary)" }} />
              </PieChart>
            </ResponsiveContainer>
          ) : empty("grades")}
        </Panel>
      </div>

      <div className="dc-grid dc-grid-main">
        <Panel title="Assessment trend" desc="Average score per assessment" Icon={TrendingUp}>
          {trend.length ? (
            <ResponsiveContainer width="100%" height={280}>
              <LineChart data={trend} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="name" tick={chartTick} axisLine={false} tickLine={false} />
                <YAxis tick={chartTick} axisLine={false} tickLine={false} width={40} />
                <Tooltip contentStyle={tooltipStyle} formatter={(v) => [`${fmt(v)}%`, "Average"]} />
                <Line type="monotone" dataKey="average" stroke="var(--primary)" strokeWidth={2} dot={{ r: 3, fill: "var(--primary)" }} />
              </LineChart>
            </ResponsiveContainer>
          ) : empty("assessments")}
        </Panel>

        <Panel title="Top performers" desc="Highest averages" Icon={Trophy} style={{ alignSelf: "start" }}>
          {topStudents.length ? (
            <ol className="ta-top">
              {topStudents.map((s, i) => (
                <li key={i}>
                  <span className="ta-rank">{i + 1}</span>
                  <div style={{ minWidth: 0 }}>
                    <div className="ta-name">{s.name}</div>
                    {s.class && <div className="ta-class">{s.class}</div>}
                  </div>
                  <span className="ta-score">{fmt(s.average)}%</span>
                </li>
              ))}
            </ol>
          ) : empty("students")}
        </Panel>
      </div>
    </Screen>
  );
}
