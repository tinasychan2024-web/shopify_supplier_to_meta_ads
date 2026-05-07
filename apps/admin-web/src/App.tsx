import { Frame, Navigation } from "@shopify/polaris";
import {
  AppsIcon,
  ChartLineIcon,
  ConnectIcon,
  HomeIcon,
  InventoryIcon,
  MegaphoneIcon,
  NoteIcon,
  OrderIcon,
  SearchIcon,
  SettingsIcon,
  ShareIcon,
} from "@shopify/polaris-icons";
import { Route, Routes, useLocation, useNavigate } from "react-router-dom";

import { Dashboard } from "./pages/Dashboard.js";
import { SupplierSearch } from "./pages/SupplierSearch.js";
import { ProductReview } from "./pages/ProductReview.js";
import { ImportCenter } from "./pages/ImportCenter.js";
import { ImportDetail } from "./pages/ImportDetail.js";
import { JobTimeline } from "./pages/JobTimeline.js";
import { PublishCenter } from "./pages/PublishCenter.js";
import { PublishResultDetail } from "./pages/PublishResultDetail.js";
import { AdJobDetail } from "./pages/AdJobDetail.js";
import { AdsCenter } from "./pages/AdsCenter.js";
import { AdTemplates } from "./pages/AdTemplates.js";
import { ApprovalQueue } from "./pages/ApprovalQueue.js";
import { EnvironmentChecks } from "./pages/EnvironmentChecks.js";
import { InventoryAlerts } from "./pages/InventoryAlerts.js";
import { AuditTrail } from "./pages/AuditTrail.js";
import { Settings } from "./pages/Settings.js";
import { ConnectionsHealth } from "./pages/ConnectionsHealth.js";
import { DeadLetterQueue } from "./pages/DeadLetterQueue.js";

const navItem = (label: string, url: string, icon: React.ComponentType) => ({
  label,
  url,
  icon,
});

export const App = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const isSelected = (path: string): boolean =>
    location.pathname === path || location.pathname.startsWith(`${path}/`);

  const onNav = (url: string) => (e: React.MouseEvent) => {
    e.preventDefault();
    navigate(url);
  };

  const navMarkup = (
    <Navigation location={location.pathname}>
      <Navigation.Section
        title="Workspace"
        items={[
          { ...navItem("Dashboard", "/", HomeIcon), selected: isSelected("/") && location.pathname === "/", onClick: onNav("/") },
          { ...navItem("Supplier Search", "/search", SearchIcon), selected: isSelected("/search"), onClick: onNav("/search") },
          { ...navItem("Import Center", "/imports", InventoryIcon), selected: isSelected("/imports"), onClick: onNav("/imports") },
          { ...navItem("Job Timeline", "/jobs", NoteIcon), selected: isSelected("/jobs"), onClick: onNav("/jobs") },
          { ...navItem("Publish Center", "/publish", ShareIcon), selected: isSelected("/publish"), onClick: onNav("/publish") },
          { ...navItem("Ads Center", "/ads", MegaphoneIcon), selected: isSelected("/ads") && location.pathname === "/ads", onClick: onNav("/ads") },
          { ...navItem("Ad Templates", "/ads/templates", ChartLineIcon), selected: isSelected("/ads/templates"), onClick: onNav("/ads/templates") },
          { ...navItem("Approvals", "/approvals", AppsIcon), selected: isSelected("/approvals"), onClick: onNav("/approvals") },
          { ...navItem("Environment", "/environment", ConnectIcon), selected: isSelected("/environment"), onClick: onNav("/environment") },
          { ...navItem("Inventory Alerts", "/inventory", OrderIcon), selected: isSelected("/inventory"), onClick: onNav("/inventory") },
          { ...navItem("Audit", "/audit", NoteIcon), selected: isSelected("/audit"), onClick: onNav("/audit") },
        ]}
      />
      <Navigation.Section
        title="Operations"
        items={[
          { ...navItem("Dead Letter Queue", "/ops/dlq", AppsIcon), selected: isSelected("/ops/dlq"), onClick: onNav("/ops/dlq") },
          { ...navItem("Connections Health", "/settings/connections", ConnectIcon), selected: isSelected("/settings/connections"), onClick: onNav("/settings/connections") },
          { ...navItem("Settings", "/settings", SettingsIcon), selected: location.pathname === "/settings", onClick: onNav("/settings") },
        ]}
      />
    </Navigation>
  );

  return (
    <Frame navigation={navMarkup}>
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/search" element={<SupplierSearch />} />
        <Route path="/products/:supplierCode/:productId" element={<ProductReview />} />
        <Route path="/imports" element={<ImportCenter />} />
        <Route path="/imports/:id" element={<ImportDetail />} />
        <Route path="/jobs" element={<JobTimeline />} />
        <Route path="/publish" element={<PublishCenter />} />
        <Route path="/publish/:id" element={<PublishResultDetail />} />
        <Route path="/ads" element={<AdsCenter />} />
        <Route path="/ads/templates" element={<AdTemplates />} />
        <Route path="/ads/:id" element={<AdJobDetail />} />
        <Route path="/environment" element={<EnvironmentChecks />} />
        <Route path="/approvals" element={<ApprovalQueue />} />
        <Route path="/inventory" element={<InventoryAlerts />} />
        <Route path="/audit" element={<AuditTrail />} />
        <Route path="/settings" element={<Settings />} />
        <Route path="/settings/connections" element={<ConnectionsHealth />} />
        <Route path="/ops/dlq" element={<DeadLetterQueue />} />
      </Routes>
    </Frame>
  );
};
