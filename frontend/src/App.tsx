import { NavLink, Navigate, Route, Routes } from "react-router-dom";
import ArticlePage from "./ArticlePage";
import ArticlesPage from "./ArticlesPage";
import TicketPage from "./TicketPage";

import DashboardPage from "./DashboardPage";
import SatisfactionPage from "./SatisfactionPage";
import TicketsPage from "./TicketsPage";

export default function App() {
  return (
    <Routes>
      <Route path="/satisfaction/:number" element={<SatisfactionPage />} />
      <Route path="*" element={<Shell />} />
    </Routes>
  );
}

function Shell() {
  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true" />
          <div>
            <div className="brand-name">Accountable</div>
            <div className="brand-product">Support</div>
          </div>
        </div>
        <nav aria-label="Main">
          <NavLink to="/tickets" className={({ isActive }) => (isActive ? "nav-link active" : "nav-link")}>
            Tickets
          </NavLink>
          <NavLink to="/articles" className={({ isActive }) => (isActive ? "nav-link active" : "nav-link")}>
            Knowledge base
          </NavLink>
          <NavLink to="/dashboard" className={({ isActive }) => (isActive ? "nav-link active" : "nav-link")}>
            Dashboard
          </NavLink>
        </nav>
        <p className="sidebar-note">Support team: Maya, Tom, Priyanka and Luis</p>
      </aside>
      <main className="main">
        <Routes>
          <Route path="/" element={<Navigate to="/tickets" replace />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/tickets" element={<TicketsPage />} />
          <Route path="/articles" element={<ArticlesPage />} />
          <Route path="/articles/new" element={<ArticlePage />} />
          <Route path="/articles/:id" element={<ArticlePage />} />
          <Route path="/tickets/:number" element={<TicketPage />} />
          <Route path="*" element={<Navigate to="/tickets" replace />} />
        </Routes>
      </main>
    </div>
  );
}
