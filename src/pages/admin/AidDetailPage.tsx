import { useLocation } from 'react-router-dom';
import { recordOriginPath } from '../../lib/navigation/smartBack';
import { goSmartBack, resolveBackTarget } from '../../lib/navigation/smartBack';
import AidDetailPage from "../finance/AidDetailPage";

export function AdminAidDetailPage() {
  return <AidDetailPage />;
}

export default AdminAidDetailPage;
