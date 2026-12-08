'use client';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { auth, db } from './firebase';
import { IL_ROLLERI, type Kullanici } from './tipler';

interface Oturum { yukleniyor: boolean; user: User | null; profil: Kullanici | null; ilMi: boolean; cikis: () => Promise<void>; }
const Ctx = createContext<Oturum>({ yukleniyor: true, user: null, profil: null, ilMi: false, cikis: async () => {} });

export function OturumSaglayici({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null | undefined>(undefined); // undefined: henüz bilinmiyor
  const [p, setP] = useState<{ uid: string; profil: Kullanici | null } | null>(null);
  useEffect(() => onAuthStateChanged(auth, setUser), []);
  useEffect(() => {
    if (!user) return;
    return onSnapshot(doc(db, 'users', user.uid),
      s => setP({ uid: user.uid, profil: s.exists() ? ({ ...(s.data() as Kullanici), uid: s.id }) : null }),
      () => setP({ uid: user.uid, profil: null }));
  }, [user]);
  const profil = user && p?.uid === user.uid ? p.profil : null;
  const yukleniyor = user === undefined || (!!user && p?.uid !== user.uid);
  const ilMi = !!profil && IL_ROLLERI.includes(profil.rol);
  return <Ctx.Provider value={{ yukleniyor, user: user ?? null, profil, ilMi, cikis: () => signOut(auth) }}>{children}</Ctx.Provider>;
}

export const useOturum = () => useContext(Ctx);
