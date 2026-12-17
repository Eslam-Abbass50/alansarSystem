import { Link } from 'react-router-dom';
import EmptyState from '../../components/EmptyState.jsx';
import { Icons } from '../../components/Icons.jsx';

export default function CustomerForm() {
  return (
    <EmptyState
      icon={<Icons.Users size={28} />}
      title="إضافة عميل جديد"
      description="يمكنك إضافة العملاء مباشرة من خلال صفحة إدارة العملاء."
      action={
        <Link to="/customers">
          <button className="btn">الانتقال إلى صفحة العملاء</button>
        </Link>
      }
    />
  );
}
