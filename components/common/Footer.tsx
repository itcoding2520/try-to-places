import { logout } from "@/app/(private)/actions";

export default function Footer() {
    return (
    <footer className="relative flex w-full justify-end text-[14px] mt-10">
        <p className="absolute left-1/2 -translate-x-1/2 text-[#9a9d94]">
            Ăn ngon nhé!
        </p>

        <form action={logout}>
            <button className="hover:underline cursor-pointer" type="submit">Đăng xuất</button>
        </form>
    </footer>
    );
}