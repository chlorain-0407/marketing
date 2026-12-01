import {createRoot} from 'react-dom/client';
import {useSyncExternalStore} from 'react';
import App from './App.tsx';
import {dismissPointsNotice, getPointsNotice, subscribePointsNotice} from './services/apiRequest';
import './index.css';

function PointsNotice() {
  const notice = useSyncExternalStore(subscribePointsNotice, getPointsNotice);
  if (!notice) return null;

  return (
    <aside role="alert" className="fixed inset-x-4 bottom-4 z-[100] mx-auto flex max-w-md flex-wrap items-center gap-3 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950 shadow-lg no-print">
      <strong>點數不足</strong>
      {notice.upgradeUrl && <a className="font-medium underline" href={notice.upgradeUrl}>查看點數方案</a>}
      <button type="button" className="ml-auto underline" onClick={dismissPointsNotice}>關閉</button>
    </aside>
  );
}

createRoot(document.getElementById('root')!).render(<><App /><PointsNotice /></>);
