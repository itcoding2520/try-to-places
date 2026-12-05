import Link from "next/link";
import { logout } from "@/app/(private)/actions";
import HomeNavigation, { SavedPlacesLink } from "./HomeNavigation";

export default function Header({ isAuthenticated }: { isAuthenticated: boolean }) {
    return (
        <header className="top-bar" id="top">
            <div className="header-brand-nav">
                <a className="header-brand" href="#top">
                    <span className="brandmark" aria-hidden="true">✦</span>
                    <span className="font-bold">Góc ăn ngon</span>
                </a>
                <span aria-hidden="true" className="header-divider" />
                <HomeNavigation isAuthenticated={isAuthenticated} />
            </div>
            <div className="header-right">
                <SavedPlacesLink isAuthenticated={isAuthenticated} />
                {isAuthenticated ? (
                    <form action={logout}><button aria-label="Đăng xuất" className="header-auth" title="Đăng xuất" type="submit"><span aria-hidden="true" className="account-avatar"><svg fill="none" height="19" viewBox="0 0 24 24" width="19"><path d="M10 4H5v16h5M14 8l4 4-4 4m4-4H9" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" /></svg></span><span className="header-auth-label">Đăng xuất</span></button></form>
                ) : (
                    <Link className="header-auth" href="/login"><span aria-hidden="true" className="account-avatar"><svg fill="none" height="19" viewBox="0 0 24 24" width="19"><path d="M14 4h5v16h-5M10 8l-4 4 4 4m-4-4h9" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.8" /></svg></span><span className="header-auth-label">Đăng nhập</span></Link>
                )}
            </div>
        </header>
    );
}
