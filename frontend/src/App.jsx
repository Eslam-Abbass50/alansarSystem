import { Routes, Route, Navigate } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import Login from './pages/Login.jsx';
import Dashboard from './pages/Dashboard.jsx';
import CenterOrders from './pages/center/CenterOrders.jsx';
import NewCenterOrder from './pages/center/NewCenterOrder.jsx';
import OrdersList from './pages/orders/OrdersList.jsx';
import NewOrder from './pages/orders/NewOrder.jsx';
import OrderDetail from './pages/orders/OrderDetail.jsx';
import OrderPrintCards from './pages/orders/OrderPrintCards.jsx';
import DepartmentsBoard from './pages/departments/DepartmentsBoard.jsx';
import FilmPlanPage from './pages/planning/FilmPlanPage.jsx';
import FilmRecipesArchivePage from './pages/recipes/FilmRecipesArchivePage.jsx';
import WasteTrackerPage from './pages/waste/WasteTrackerPage.jsx';
import PricingPage from './pages/pricing/PricingPage.jsx';
import CalculatorsPage from './pages/calculators/CalculatorsPage.jsx';
import ExcelImportPage from './pages/import/ExcelImportPage.jsx';
import UsersManagementPage from './pages/users/UsersManagementPage.jsx';
import HrPage from './pages/hr/HrPage.jsx';
import ProductionDashboardPage from './pages/prodmgmt/ProductionDashboardPage.jsx';
import StageProductionPage from './pages/prodmgmt/StageProductionPage.jsx';
import ProductionWastePage from './pages/prodmgmt/ProductionWastePage.jsx';
import ProductionTrackingPage from './pages/prodmgmt/ProductionTrackingPage.jsx';
import ProductionReportsPage from './pages/prodmgmt/ProductionReportsPage.jsx';
import QualityModulePage from './pages/quality/QualityModulePage.jsx';
import ItModulePage from './pages/it/ItModulePage.jsx';
import DeveloperPage from './pages/developer/DeveloperPage.jsx';
import CustomersList from './pages/customers/CustomersList.jsx';
import ArchiveList from './pages/archive/ArchiveList.jsx';
import ArchiveDetail from './pages/archive/ArchiveDetail.jsx';
import ArchivePrint from './pages/archive/ArchivePrint.jsx';
import SelectSourceOrder from './pages/archive/SelectSourceOrder.jsx';
import NewArchiveOrder from './pages/archive/NewArchiveOrder.jsx';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<Login />} />

      <Route
        element={
          <ProtectedRoute>
            <Layout />
          </ProtectedRoute>
        }
      >
        <Route path="/" element={<Dashboard />} />

        {/* إدارة الإنتاج (Production Management Module) */}
        <Route path="/prod-mgmt" element={<ProtectedRoute allowedRoles={['FACTORY_GM', 'PRODUCTION_MANAGER', 'QUALITY_MANAGER', 'STAGE_SUPERVISOR', 'SHIFT_SUPERVISOR']}><ProductionDashboardPage /></ProtectedRoute>} />
        <Route path="/prod-mgmt/film" element={<ProtectedRoute allowedRoles={['FACTORY_GM', 'PRODUCTION_MANAGER', 'QUALITY_MANAGER', 'STAGE_SUPERVISOR', 'SHIFT_SUPERVISOR']}><StageProductionPage stageKey="FILM" /></ProtectedRoute>} />
        <Route path="/prod-mgmt/print" element={<ProtectedRoute allowedRoles={['FACTORY_GM', 'PRODUCTION_MANAGER', 'QUALITY_MANAGER', 'STAGE_SUPERVISOR', 'SHIFT_SUPERVISOR']}><StageProductionPage stageKey="PRINT" /></ProtectedRoute>} />
        <Route path="/prod-mgmt/lamination" element={<ProtectedRoute allowedRoles={['FACTORY_GM', 'PRODUCTION_MANAGER', 'QUALITY_MANAGER', 'STAGE_SUPERVISOR', 'SHIFT_SUPERVISOR']}><StageProductionPage stageKey="LAMINATION" /></ProtectedRoute>} />
        <Route path="/prod-mgmt/slitter" element={<ProtectedRoute allowedRoles={['FACTORY_GM', 'PRODUCTION_MANAGER', 'QUALITY_MANAGER', 'STAGE_SUPERVISOR', 'SHIFT_SUPERVISOR']}><StageProductionPage stageKey="SLITTER" /></ProtectedRoute>} />
        <Route path="/prod-mgmt/cutting" element={<ProtectedRoute allowedRoles={['FACTORY_GM', 'PRODUCTION_MANAGER', 'QUALITY_MANAGER', 'STAGE_SUPERVISOR', 'SHIFT_SUPERVISOR']}><StageProductionPage stageKey="CUTTING" /></ProtectedRoute>} />
        <Route path="/prod-mgmt/tracking" element={<ProtectedRoute allowedRoles={['FACTORY_GM', 'PRODUCTION_MANAGER', 'QUALITY_MANAGER', 'WAREHOUSE_MANAGER', 'STAGE_SUPERVISOR', 'SHIFT_SUPERVISOR']}><ProductionTrackingPage /></ProtectedRoute>} />
        <Route path="/prod-mgmt/waste" element={<ProtectedRoute allowedRoles={['FACTORY_GM', 'PRODUCTION_MANAGER', 'QUALITY_MANAGER', 'STAGE_SUPERVISOR', 'SHIFT_SUPERVISOR']}><ProductionWastePage /></ProtectedRoute>} />
        <Route path="/prod-mgmt/reports" element={<ProtectedRoute allowedRoles={['FACTORY_GM', 'PRODUCTION_MANAGER', 'QUALITY_MANAGER', 'STAGE_SUPERVISOR', 'SHIFT_SUPERVISOR']}><ProductionReportsPage /></ProtectedRoute>} />

        {/* السنتر */}
        <Route path="/center" element={<CenterOrders />} />
        <Route path="/center/new" element={<ProtectedRoute allowedRoles={['FACTORY_GM', 'PRODUCTION_MANAGER', 'QUALITY_MANAGER']}><NewCenterOrder /></ProtectedRoute>} />
        <Route path="/center/:id" element={<OrderDetail />} />

        {/* الأستاك وأوامر الشغل */}
        <Route path="/orders" element={<OrdersList />} />
        <Route path="/orders/new" element={<ProtectedRoute allowedRoles={['FACTORY_GM', 'PRODUCTION_MANAGER', 'QUALITY_MANAGER']}><NewOrder /></ProtectedRoute>} />
        <Route path="/orders/:id" element={<OrderDetail />} />

        {/* أرشيف خلطات الفيلم وخطة الفيلم */}
        <Route path="/film-recipes" element={<ProtectedRoute allowedRoles={['FACTORY_GM', 'PRODUCTION_MANAGER']}><FilmRecipesArchivePage /></ProtectedRoute>} />
        <Route path="/film-plan" element={<ProtectedRoute allowedRoles={['FACTORY_GM', 'PRODUCTION_MANAGER', 'WAREHOUSE_MANAGER']}><FilmPlanPage /></ProtectedRoute>} />

        {/* الأقسام والعمليات والجودة */}
        <Route path="/departments" element={<DepartmentsBoard />} />
        <Route path="/waste" element={<ProtectedRoute allowedRoles={['FACTORY_GM', 'PRODUCTION_MANAGER', 'QUALITY_MANAGER']}><WasteTrackerPage /></ProtectedRoute>} />
        <Route path="/calculators" element={<ProtectedRoute allowedRoles={['FACTORY_GM', 'QUALITY_MANAGER']}><CalculatorsPage /></ProtectedRoute>} />

        {/* العملاء والأرشيف */}
        <Route path="/customers" element={<CustomersList />} />
        <Route path="/archive" element={<ArchiveList />} />
        <Route path="/archive/new" element={<ProtectedRoute allowedRoles={['FACTORY_GM', 'PRODUCTION_MANAGER', 'QUALITY_MANAGER']}><SelectSourceOrder /></ProtectedRoute>} />
        <Route path="/archive/new/form" element={<ProtectedRoute allowedRoles={['FACTORY_GM', 'PRODUCTION_MANAGER', 'QUALITY_MANAGER']}><NewArchiveOrder /></ProtectedRoute>} />
        <Route path="/archive/:year/:orderNumber" element={<ArchiveDetail />} />
        <Route path="/archive/:orderNumber" element={<ArchiveDetail />} />

        {/* مديول الجودة وخطة الطباعة */}
        <Route path="/quality" element={<ProtectedRoute allowedRoles={['FACTORY_GM', 'QUALITY_MANAGER', 'PRODUCTION_MANAGER']}><QualityModulePage /></ProtectedRoute>} />

        {/* مديول تكنولوجيا المعلومات والصيانة */}
        <Route path="/it" element={<ProtectedRoute allowedRoles={['FACTORY_GM', 'IT_MANAGER']}><ItModulePage /></ProtectedRoute>} />

        {/* الموارد البشرية والبصمة */}
        <Route path="/hr" element={<ProtectedRoute allowedRoles={['FACTORY_GM', 'HR_MANAGER']}><HrPage /></ProtectedRoute>} />

        {/* خاص بمدير عام المصنع فقط */}
        <Route path="/pricing" element={<ProtectedRoute allowedRoles={['FACTORY_GM']}><PricingPage /></ProtectedRoute>} />
        <Route path="/import" element={<ProtectedRoute allowedRoles={['FACTORY_GM']}><ExcelImportPage /></ProtectedRoute>} />
        <Route path="/users" element={<ProtectedRoute allowedRoles={['FACTORY_GM']}><UsersManagementPage /></ProtectedRoute>} />

        {/* صفحة المطور */}
        <Route path="/developer" element={<DeveloperPage />} />
      </Route>

      <Route path="/orders/:id/print" element={<ProtectedRoute><OrderPrintCards /></ProtectedRoute>} />
      <Route path="/archive/:year/:orderNumber/print" element={<ProtectedRoute><ArchivePrint /></ProtectedRoute>} />
      <Route path="/archive/:orderNumber/print" element={<ProtectedRoute><ArchivePrint /></ProtectedRoute>} />

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
