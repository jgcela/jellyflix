import { useNavigate } from 'react-router-dom';
import Message from '../components/common/Message';

export default function NotFound() {
  const navigate = useNavigate();
  return <Message title="Page not found" action="Go home" onAction={() => navigate('/', { replace: true })} />;
}
