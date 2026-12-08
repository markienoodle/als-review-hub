import React, { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from './lib/db.js';
import { getSessionId, clearSession } from './lib/auth.js';
import { initSync } from './lib/fileSync.js';
import { useRoute, href } from './lib/router.js';
import { logEvent } from './lib/db.js';
import Auth from './pages/Auth.jsx';
import SyncBadge from './components/SyncBadge.jsx';
import { Home, SubjectPage } from './pages/Home.jsx';
import Lesson from './pages/Lesson.jsx';
import { ModulePage } from './pages/Tests.jsx';
import Exam from './pages/Exam.jsx';
import Result from './pages/Result.jsx';
import Progress from './pages/Progress.jsx';
import Survey from './pages/Survey.jsx';
import { Resources, Upload } from './pages/Modules.jsx';
import Students from './pages/Students.jsx';
import Researcher from './pages/Researcher.jsx';
import DataPage from './pages/Data.jsx';

const STUDENT_TABS = [
  ['home', '🏠', 'Subjects'],
  ['progress', '📊', 'My progress'],
  ['survey', '💬', 'Feedback'],
];
const ADMIN_TABS = [
  ['resources', '📚', 'Resources'],
  ['students', '👥', 'Students'],
  ['research', '🔬', 'Research'],
  ['data', '💾', 'Data'],
];

export default function App() {
  const [uid, setUid] = useState(getSessionId);
  const user = useLiveQuery(() => (uid ? db.users.get(uid) : null), [uid], undefined);
  const route = useRoute();

  useEffect(() => { initSync(); }, []);
  useEffect(() => { if (user?.role === 'student') logEvent(user.id, 'session_start'); }, [user?.id]);

  if (uid && user === undefined) return null;
  if (!uid || !user) {
    return <div className="app"><main><Auth onLogin={(u) => { setUid(u.id); location.hash = ''; }} /></main></div>;
  }

  const admin = user.role === 'admin';
  const tabs = admin ? ADMIN_TABS : STUDENT_TABS;
  const [r0, r1, r2] = route;
  const section = r0 || (admin ? 'resources' : 'home');
  const activeTab = (() => {
    if (admin) return ['upload', 'modules'].includes(section) ? 'resources' : section === 'review' ? 'students' : section;
    return ['subject', 'lesson', 'tests', 'exam', 'result'].includes(section) ? 'home' : section;
  })();

  function logout() {
    clearSession();
    setUid(null);
    location.hash = '';
  }

  let page;
  if (admin) {
    if (section === 'resources') page = <Resources />;
    else if (section === 'upload') page = <Upload key={r1 || 'new'} moduleId={r1} />;
    else if (section === 'students') page = <Students />;
    else if (section === 'review') page = <Result user={user} examId={r1} admin />;
    else if (section === 'research') page = <Researcher />;
    else if (section === 'data') page = <DataPage />;
    else page = <Resources />;
  } else {
    if (section === 'subject') page = <SubjectPage user={user} subjectId={r1} />;
    else if (section === 'lesson') page = <Lesson user={user} lessonId={r1} key={r1} />;
    else if (section === 'tests') page = <ModulePage user={user} moduleId={r1} />;
    else if (section === 'exam') page = <Exam key={`${r1}-${r2}`} user={user} moduleId={r1} passageId={r2} />;
    else if (section === 'result') page = <Result user={user} examId={r1} />;
    else if (section === 'progress') page = <Progress user={user} />;
    else if (section === 'survey') page = <Survey learnerId={user.id} />;
    else page = <Home user={user} />;
  }

  return (
    <div className="app">
      <header className="header">
        <a className="logo" href={href(admin ? 'resources' : 'home')}><span className="mark">🎓</span><span>ALS Review Hub</span></a>
        <SyncBadge />
        <div className="user-chip">
          <span className="avatar" aria-hidden="true">{(user.displayName || user.username)[0].toUpperCase()}</span>
          <span className="name">{user.displayName}{admin ? ' · uploader' : ''}</span>
          <button className="btn ghost small" onClick={logout}>Log out</button>
        </div>
      </header>
      <nav className="tabbar" aria-label="Main">
        {tabs.map(([id, ic, label]) => (
          <a key={id} href={href(id)} className={`tab ${activeTab === id ? 'active' : ''}`} aria-current={activeTab === id ? 'page' : undefined}>
            <span className="ic" aria-hidden="true">{ic}</span><span>{label}</span>
          </a>
        ))}
      </nav>
      <main>{page}</main>
      <div className="footer">Supplementary resource only. It does not replace official DepEd modules or certified instruction.</div>
    </div>
  );
}
