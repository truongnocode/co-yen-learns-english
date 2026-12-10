import AppNav from './AppNav';
import Snow from './Snow';

/**
 * Khung trang học sinh «Đêm tuyết»: cảnh nền, tuyết, góc trên + thanh dưới (AppNav).
 * scene: full = cảnh rõ (cổng vào) · dim = cảnh mờ sau chữ (mặc định) · none = trang tự có nền.
 */
const PageShell = ({ children, withNavbar = true, scene = 'dim' }: { children: React.ReactNode; withNavbar?: boolean; scene?: 'full' | 'dim' | 'none' }) => (
  <div className="nx nx-page" data-scene={scene}>
    <div className="scene" aria-hidden="true" />
    <Snow />
    {withNavbar && <AppNav />}
    <div className={`nx-body ${withNavbar ? 'nx-body--nav' : ''}`}>{children}</div>
  </div>
);

export default PageShell;
