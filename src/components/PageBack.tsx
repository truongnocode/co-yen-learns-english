import { useNavigate } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';

/** Nút quay lại thống nhất của mọi trang con (về trang trước; mở thẳng bằng đường dẫn thì về Đường đi). */
const PageBack = ({ className = '' }: { className?: string }) => {
  const navigate = useNavigate();
  const back = () => { if ((window.history.state?.idx ?? 0) > 0) navigate(-1); else navigate('/dashboard'); };
  return <button type="button" onClick={back} className={`nx-back ${className}`}><ChevronLeft aria-hidden /> Quay lại</button>;
};

export default PageBack;
