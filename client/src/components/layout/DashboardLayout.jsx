import { Outlet } from 'react-router-dom';
import Sidebar from './Sidebar';

/** Shell for signed-in pages: sidebar + scrollable content. */
export default function DashboardLayout() {
  return (
    <div className="app-shell">
      <Sidebar />
      <main className="app-main" id="main">
        <Outlet />
      </main>
    </div>
  );
}
