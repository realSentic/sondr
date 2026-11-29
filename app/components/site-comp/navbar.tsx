"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import type { User } from "@supabase/supabase-js";
import { supabase } from "@/app/lib/supabase";

export default function Navbar() {
    const router = useRouter();
    const menuRef = useRef<HTMLDivElement>(null);
    const reduceMotion = useReducedMotion();
    const [loading, setLoading] = useState(true);
    const [loggedIn, setLoggedIn] = useState(false);
    const [name, setName] = useState("");
    const [username, setUsername] = useState("");
    const [avatarUrl, setAvatarUrl] = useState("");
    const [open, setOpen] = useState(false);

    // the menu drops with a small bounce, then its items appear one by one
    const menuVariants = {
        hidden: { opacity: 0, y: -10, scale: 0.94 },
        visible: {
            opacity: 1,
            y: 0,
            scale: 1,
            transition: reduceMotion
                ? { duration: 0 }
                : {
                      type: "spring" as const,
                      stiffness: 520,
                      damping: 16, // lower = bouncier
                      staggerChildren: 0.07, // gap between each item
                      delayChildren: 0.1,
                  },
        },
        exit: {
            opacity: 0,
            y: -6,
            scale: 0.97,
            transition: { duration: reduceMotion ? 0 : 0.12 },
        },
    };

    const itemVariants = {
        hidden: { opacity: 0, x: -8 },
        visible: {
            opacity: 1,
            x: 0,
            transition: reduceMotion
                ? { duration: 0 }
                : { type: "spring" as const, stiffness: 500, damping: 30 },
        },
    };

    // "+" create button: the box lifts and grows on hover, the plus spins a quarter turn
    const createBoxVariants = {
        rest: { scale: 1, y: 0 },
        hover: {
            scale: 1.08,
            y: -2,
            transition: { type: "spring" as const, stiffness: 400, damping: 14 },
        },
        tap: { scale: 0.92, y: 0 },
    };

    const createPlusVariants = {
        rest: { rotate: 0 },
        hover: {
            rotate: 90,
            transition: { type: "spring" as const, stiffness: 300, damping: 15 },
        },
        tap: { rotate: 180 },
    };

    useEffect(() => {
        function applyUser(user: User | null) {
            const meta = user?.user_metadata;
            setLoggedIn(!!user);
            setName(meta?.display_name || meta?.username || user?.email?.split("@")[0] || "");
            setUsername(meta?.username || "");
            setAvatarUrl(meta?.avatar_url || "");
        }

        supabase.auth
            .getUser()
            .then(({ data, error }) => {
                if (error) console.error("getUser error:", error);
                applyUser(data?.user ?? null);
            })
            .catch((err) => {
                console.error("getUser threw:", err);
                applyUser(null);
            })
            .finally(() => setLoading(false));

        const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
            applyUser(session?.user ?? null);
        });

        return () => listener.subscription.unsubscribe();
    }, []);

    useEffect(() => {
        function handleClick(e: MouseEvent) {
            if (menuRef.current && !menuRef.current.contains(e.target as Node)) setOpen(false);
        }
        function handleKey(e: KeyboardEvent) {
            if (e.key === "Escape") setOpen(false);
        }

        document.addEventListener("mousedown", handleClick);
        document.addEventListener("keydown", handleKey);
        return () => {
            document.removeEventListener("mousedown", handleClick);
            document.removeEventListener("keydown", handleKey);
        };
    }, []);

    async function handleLogout() {
        await supabase.auth.signOut();
        setOpen(false);
        router.push("/");
        router.refresh();
    }

    return (
        <header>
            <nav className="mx-auto flex w-full max-w-7xl items-center gap-20 px-6 py-5">
                <div className="flex items-center justify-center">
                    <Link href="/" className="font-display text-3xl">Sondr.</Link>
                </div>

                <div className="flex flex-1 items-center justify-between">
                    <div>
                        <ul className="flex gap-10 text-sm text-mute">
                            <li className="hover:text-(--accent) duration-300"><Link href="#">Discover</Link></li>
                            <li className="hover:text-(--accent) duration-300"><Link href="#">Challenges</Link></li>
                            <li className="hover:text-(--accent) duration-300"><Link href="#">My Library</Link></li>
                        </ul>
                    </div>

                    {!loading && !loggedIn && (
                        <div>
                            <ul className="flex items-center gap-3 text-sm">
                                <li><Link href="/signin" className="block rounded-md border border-line px-4 py-2">Sign In</Link></li>
                                <li><Link href="/signup" className="block rounded-md border border-line bg-paper text-ink px-4 py-2">Sign Up</Link></li>
                            </ul>
                        </div>
                    )}

                    {!loading && loggedIn && (
                        <div className="flex items-center gap-3">
                            {/* create button: only rendered for logged-in users */}
                            <motion.div
                                initial="rest"
                                whileHover={reduceMotion ? undefined : "hover"}
                                whileTap={reduceMotion ? undefined : "tap"}
                                variants={createBoxVariants}
                            >
                                <Link
                                    href="/create"
                                    aria-label="Create a playlist"
                                    title="Create a playlist"
                                    className="flex size-10 items-center justify-center rounded-md bg-paper text-ink"
                                >
                                    <motion.svg
                                        variants={createPlusVariants}
                                        width="18"
                                        height="18"
                                        viewBox="0 0 18 18"
                                        fill="none"
                                        stroke="currentColor"
                                        strokeWidth="2"
                                        strokeLinecap="round"
                                        aria-hidden="true"
                                    >
                                        <path d="M9 3v12M3 9h12" />
                                    </motion.svg>
                                </Link>
                            </motion.div>

                            <div ref={menuRef} className="relative">
                                <button type="button" onClick={() => setOpen(!open)} aria-haspopup="menu" aria-expanded={open} className="flex items-center gap-3 rounded-md border border-line px-3 py-1.5 text-sm hover:border-paper transition-colors">
                                    <span className="size-7 shrink-0 overflow-hidden rounded-full border border-line bg-raised flex items-center justify-center font-display text-sm text-mute">{avatarUrl ? <Image src={avatarUrl} alt="" width={28} height={28} className="size-full object-cover" /> : name.charAt(0).toUpperCase()}</span>
                                    <span className="max-w-32 truncate">{name}</span>
                                    <span className={`text-mute text-xs transition-transform ${open ? "rotate-180" : ""}`}>▾</span>
                                </button>

                                <AnimatePresence>
                                    {open && (
                                        <motion.div
                                            role="menu"
                                            variants={menuVariants}
                                            initial="hidden"
                                            animate="visible"
                                            exit="exit"
                                            className="absolute right-0 z-50 mt-2 w-48 origin-top-right rounded-md border border-line bg-surface py-1 text-sm"
                                        >
                                            <motion.div variants={itemVariants}>
                                                <Link href={username ? `/u/${encodeURIComponent(username)}/profile` : "/settings"} role="menuitem" onClick={() => setOpen(false)} className="block px-4 py-2 text-paper hover:bg-raised transition-colors">Profile</Link>
                                            </motion.div>
                                            <motion.div variants={itemVariants}>
                                                <Link href="/settings" role="menuitem" onClick={() => setOpen(false)} className="block px-4 py-2 text-paper hover:bg-raised transition-colors">Settings</Link>
                                            </motion.div>
                                            <motion.div variants={itemVariants}>
                                                <button type="button" role="menuitem" onClick={handleLogout} className="block w-full px-4 py-2 text-left text-paper hover:bg-raised transition-colors">Log out</button>
                                            </motion.div>
                                        </motion.div>
                                    )}
                                </AnimatePresence>
                            </div>
                        </div>
                    )}
                </div>
            </nav>
        </header>
    );
}