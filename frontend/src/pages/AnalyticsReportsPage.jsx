import React, { useEffect, useState } from 'react';
import { FileDown, Printer, Trophy } from 'lucide-react';
import { apiRequest, downloadWithAuth } from '../services/api';
import { BarChart } from '../components/Charts';

export default function AnalyticsReportsPage() {
  const [overview, setOverview] = useState(null);
  const [bd, setBd] = useState({ batches: [], departments: [] });
  const [leaderboard, setLeaderboard] = useState([]);

  useEffect(() => {
    Promise.all([
      apiRequest('/analytics/overview'),
      apiRequest('/analytics/batches-departments'),
      apiRequest('/analytics/leaderboard'),
    ]).then(([ov, bdRes, lb]) => {
      setOverview(ov);
      setBd(bdRes);
      setLeaderboard(lb.leaderboard || []);
    });
  }, []);

  async function openPrintableReport() {
    const html = await apiRequest('/reports/export?type=institution&format=html', { responseType: 'text' });
    const win = window.open('', '_blank');
    if (win) {
      win.document.write(html);
      win.document.close();
    }
  }

  if (!overview) return <div className="card">Loading PostgreSQL analytics...</div>;

  return (
    <div>
      <div className="card-header">
        <div>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800 }}>Analytics & Institutional Reports</h1>
          <p style={{ margin: '4px 0 0', color: 'var(--text-secondary)', fontSize: 14 }}>
            Powered by PostgreSQL Analytics Store &amp; PHP 8.5 Reporting Engine
          </p>
        </div>
        <div style={{ display: 'flex', gap: 10 }}>
          <button className="btn btn-secondary btn-sm" onClick={() => downloadWithAuth('/reports/export?type=institution&format=csv', 'rsr_analytics_report.csv')}>
            <FileDown size={15} /> Export Excel/CSV
          </button>
          <button className="btn btn-primary btn-sm" onClick={openPrintableReport}>
            <Printer size={15} /> Printable PDF Report (PHP)
          </button>
        </div>
      </div>

      <div className="grid-2" style={{ marginBottom: 20 }}>
        <div className="card">
          <h3 className="card-title" style={{ marginBottom: 14 }}>Batch Performance</h3>
          <BarChart items={bd.batches} labelKey="batch_name" valueKey="avg_percentage" />
        </div>
        <div className="card">
          <h3 className="card-title" style={{ marginBottom: 14 }}>Department Performance</h3>
          <BarChart items={bd.departments} labelKey="department_name" valueKey="avg_percentage" />
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <h3 className="card-title"><Trophy size={18} color="#d97706" /> Top Performers Leaderboard</h3>
        </div>
        <div className="table-wrap">
          <table className="table">
            <thead><tr><th>Rank</th><th>Student</th><th>Batch</th><th>Department</th><th>Exams</th><th>Avg Score</th><th>Accuracy</th></tr></thead>
            <tbody>
              {leaderboard.map((row, idx) => (
                <tr key={row.student_id}>
                  <td><strong>#{idx + 1}</strong></td>
                  <td><strong>{row.student_name}</strong></td>
                  <td>{row.batch_name || '-'}</td>
                  <td>{row.department_name || '-'}</td>
                  <td>{row.exams_taken}</td>
                  <td><span className="badge badge-green">{row.avg_percentage}%</span></td>
                  <td>{row.avg_accuracy}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
