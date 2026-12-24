import React, { useEffect, useRef, useState } from "react";
import { QRCodeCanvas } from "qrcode.react";
import { Html5Qrcode } from "html5-qrcode";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  signOut,
  onAuthStateChanged
} from "firebase/auth";
import {
  doc,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  onSnapshot,
  increment,
  writeBatch
} from "firebase/firestore";
import { auth, db } from "./firebase";

const THEMES = {
  dorado: {
    label: "Oro Élite",
    accentBg: "bg-amber-500 hover:bg-amber-400 text-zinc-950",
    accentText: "text-amber-400",
    borderCard: "border-amber-500/45",
    stampActive: "bg-amber-500 text-zinc-950 shadow-lg shadow-amber-500/20",
    cardGradient: "from-zinc-900 via-zinc-950 to-amber-950/35",
    waveBg: "bg-amber-500/20"
  },
  esmeralda: {
    label: "Studio Esmeralda",
    accentBg: "bg-emerald-500 hover:bg-emerald-400 text-zinc-950",
    accentText: "text-emerald-400",
    borderCard: "border-emerald-500/45",
    stampActive: "bg-emerald-500 text-zinc-950 shadow-lg shadow-emerald-500/20",
    cardGradient: "from-zinc-900 via-zinc-950 to-emerald-950/35",
    waveBg: "bg-emerald-500/20"
  },
  cobre: {
    label: "Cobre Urbano",
    accentBg: "bg-orange-500 hover:bg-orange-400 text-zinc-950",
    accentText: "text-orange-400",
    borderCard: "border-orange-500/45",
    stampActive: "bg-orange-500 text-zinc-950 shadow-lg shadow-orange-500/20",
    cardGradient: "from-zinc-900 via-zinc-950 to-orange-950/35",
    waveBg: "bg-orange-500/20"
  }
};

const RANK_ORDER = ["normal", "platino", "vip", "diamante"];

const RANK_CONFIG = {
  normal: {
    label: "Cliente Normal",
    badge: "NORMAL",
    badgeClass: "bg-zinc-950/75 text-zinc-100 border-zinc-400/50",
    bgImage: "/TarjetaNormal.png?v=4",
    fallbackBgImages: ["/TarjetaNormal.png?v=3", "/TarjetaNormal.png?v=2", "/TarjetaNormal.png"],
    borderCard: "border-zinc-400/55",
    accentText: "text-zinc-200",
    footerTextClass: "text-zinc-100",
    target: 6,
    benefit: "6to corte: facial gratis. Al pasar, subes a Platino"
  },
  platino: {
    label: "Cliente Platino",
    badge: "PLATINO",
    badgeClass: "bg-slate-950/75 text-slate-100 border-slate-300/60",
    bgImage: "/TarjetaPlatino.png?v=4",
    fallbackBgImages: [
      "/TarjetaPlatino.png?v=3",
      "/TarjetaPlateada.png?v=4",
      "/TarjetaPlateada.png?v=2",
      "/TarjetaPlateada.png"
    ],
    borderCard: "border-slate-300/75",
    accentText: "text-slate-100",
    footerTextClass: "text-white",
    target: 6,
    benefit: "Rango Platino: facial gratis en el 6to corte. Siguiente rango: VIP"
  },
  vip: {
    label: "Cliente VIP",
    badge: "VIP",
    badgeClass: "bg-zinc-950/80 text-amber-300 border-amber-300/70",
    bgImage: "/TarjetaDorada.png?v=4",
    fallbackBgImages: ["/TarjetaDorada.png?v=3", "/TarjetaDorada.png?v=2", "/TarjetaDorada.png"],
    borderCard: "border-amber-300/80",
    accentText: "text-amber-300",
    footerTextClass: "text-amber-50",
    target: 6,
    benefit: "Rango VIP: facial gratis en el 6to corte. Siguiente rango: Diamante"
  },
  diamante: {
    label: "Cliente Diamante",
    badge: "DIAMANTE",
    badgeClass: "bg-cyan-950/85 text-cyan-200 border-cyan-300/80",
    bgImage: "/TarjetaDiamante.png?v=4",
    fallbackBgImages: ["/TarjetaDiamante.png?v=3", "/TarjetaDiamante.png?v=2", "/TarjetaDiamante.png"],
    fallbackStyle: {
      background:
        "radial-gradient(circle at 20% 15%, rgba(165,243,252,0.45), transparent 45%), radial-gradient(circle at 85% 80%, rgba(192,132,252,0.35), transparent 50%), linear-gradient(135deg, #0f172a 0%, #164e63 48%, #312e81 100%)"
    },
    borderCard: "border-cyan-300/85",
    accentText: "text-cyan-200",
    footerTextClass: "text-cyan-50",
    target: 6,
    benefit: "Nivel máximo Diamante: atención VIP prioritaria y facial gratis en el 6to corte"
  }
};

const SEASON_COLORS = {
  Invierno: "#38bdf8",
  Primavera: "#34d399",
  Verano: "#fbbf24",
  Otoño: "#fb923c"
};

const MAX_LOGIN_ATTEMPTS = 5;
const LOCKOUT_MS = 60_000;

function getLocalDayKey(input = new Date()) {
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return "";
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getSeasonFromDate(input) {
  const d = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(d.getTime())) return "Invierno";
  const m = d.getMonth() + 1;
  const day = d.getDate();
  if ((m === 12 && day >= 21) || m === 1 || m === 2 || (m === 3 && day < 20)) {
    return "Invierno";
  }
  if ((m === 3 && day >= 20) || m === 4 || m === 5 || (m === 6 && day < 21)) {
    return "Primavera";
  }
  if ((m === 6 && day >= 21) || m === 7 || m === 8 || (m === 9 && day < 22)) {
    return "Verano";
  }
  return "Otoño";
}

function matchesPeriod(isoString, period, now = new Date()) {
  if (period === "all") return true;
  if (!isoString) return false;
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return false;

  if (period === "dia") {
    return getLocalDayKey(d) === getLocalDayKey(now);
  }
  if (period === "semana") {
    const startOfWeek = new Date(now);
    const dayOffset = (startOfWeek.getDay() + 6) % 7; // Lunes = 0
    startOfWeek.setDate(startOfWeek.getDate() - dayOffset);
    startOfWeek.setHours(0, 0, 0, 0);
    return d >= startOfWeek && d <= now;
  }
  if (period === "mes") {
    return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth();
  }
  if (period === "anio") {
    return d.getFullYear() === now.getFullYear();
  }
  return true;
}

function hasStampedToday(client) {
  if (!client?.ultimoCorte) return false;
  return getLocalDayKey(client.ultimoCorte) === getLocalDayKey(new Date());
}

function isValidEmailStrict(value = "") {
  const clean = value.trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(clean);
}

function normalizePhone10(value = "") {
  return (value || "").replace(/\D/g, "").slice(0, 10);
}

function validatePasswordStrict(pwd = "", isRegister = false) {
  if (!pwd || pwd.length < 6) {
    return "La contraseña debe tener al menos 6 caracteres.";
  }
  if (/^\d+$/.test(pwd)) {
    return "La contraseña no puede contener solo números. Incluye letras.";
  }
  if (isRegister) {
    if (pwd.length < 8) {
      return "Para crear tu tarjeta, usa una contraseña de al menos 8 caracteres.";
    }
    if (!/[A-Za-z]/.test(pwd) || !/\d/.test(pwd)) {
      return "La contraseña debe incluir al menos una letra y un número.";
    }
  }
  return "";
}

function mapAuthError(err) {
  const code = err?.code || "";
  if (
    code === "auth/invalid-credential" ||
    code === "auth/wrong-password" ||
    code === "auth/user-not-found"
  ) {
    return "Credenciales incorrectas. Verifica tu dato de acceso y contraseña.";
  }
  if (code === "auth/too-many-requests") {
    return "Demasiados intentos. Espera un momento e intenta de nuevo.";
  }
  if (code === "auth/user-disabled") {
    return "Esta cuenta está deshabilitada. Contacta a la barbería.";
  }
  if (code === "auth/email-already-in-use") {
    return "Ese teléfono o correo ya tiene una tarjeta registrada.";
  }
  if (code === "auth/weak-password") {
    return "Contraseña muy débil. Usa al menos 8 caracteres con letras y números.";
  }
  return "No se pudo completar el acceso. Revisa tus datos.";
}

function normalizeRank(rank, cycles = 0) {
  const clean = (rank || "").toLowerCase().trim();
  if (clean === "diamante" || clean === "diamond") return "diamante";
  if (cycles >= 3 && clean === "vip") return "diamante";
  if (clean === "vip") return "vip";
  if (clean === "platino" || clean === "plata" || clean === "premium") return "platino";
  if (clean === "normal") return "normal";
  if (cycles >= 3) return "diamante";
  if (cycles >= 2) return "vip";
  if (cycles >= 1) return "platino";
  return "normal";
}

function getRankFromCycles(cycles = 0) {
  if (cycles >= 3) return "diamante";
  if (cycles >= 2) return "vip";
  if (cycles >= 1) return "platino";
  return "normal";
}

function getNextRankOnCycleComplete(prevRank, nextCycles = 0) {
  const normalizedPrev = normalizeRank(prevRank, 0);
  const prevIdx = RANK_ORDER.indexOf(normalizedPrev);
  const steppedRank =
    prevIdx >= 0 && prevIdx < RANK_ORDER.length - 1
      ? RANK_ORDER[prevIdx + 1]
      : "diamante";
  const cycleRank = getRankFromCycles(nextCycles);
  return RANK_ORDER.indexOf(cycleRank) > RANK_ORDER.indexOf(steppedRank)
    ? cycleRank
    : steppedRank;
}

function getRewardTarget(rank, cycles = 0) {
  const key = normalizeRank(rank, cycles);
  return (RANK_CONFIG[key] || RANK_CONFIG.normal).target;
}

function phoneToAuthEmail(phone) {
  const clean = (phone || "").replace(/\D/g, "");
  return `${clean}@studioelite.local`;
}

function generateCardNumber(phone) {
  const clean = (phone || "").replace(/\D/g, "").slice(-4).padStart(4, "0");
  const randomPart = Math.floor(1000 + Math.random() * 9000);
  return `ELITE-${clean}-${randomPart}`;
}

function formatCloseDate(isoString) {
  if (!isoString) return "Sin fecha";
  const d = new Date(isoString);
  if (Number.isNaN(d.getTime())) return isoString;
  return d.toLocaleString("es-MX", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function getInitials(fullName = "") {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "BB";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function BarberAvatar({ barber, sizeClass = "w-11 h-11", theme }) {
  const [imgFailed, setImgFailed] = useState(false);
  const photoUrl = (barber?.foto || barber?.photoUrl || barber?.avatar || "").trim();

  if (photoUrl && !imgFailed) {
    return (
      <img
        src={photoUrl}
        alt={barber?.nombre || "Barbero"}
        onError={() => setImgFailed(true)}
        className={`${sizeClass} rounded-xl object-cover border border-zinc-700 shrink-0`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} rounded-xl flex items-center justify-center font-black text-xs shrink-0 ${theme.accentBg}`}
    >
      {getInitials(barber?.nombre)}
    </div>
  );
}

function CardBackgroundImage({ rankInfo }) {
  const candidates = [rankInfo.bgImage, ...(rankInfo.fallbackBgImages || [])];
  const [idx, setIdx] = useState(0);
  const [exhausted, setExhausted] = useState(false);

  useEffect(() => {
    setIdx(0);
    setExhausted(false);
  }, [rankInfo.bgImage]);

  if (exhausted) {
    return (
      <div
        style={rankInfo.fallbackStyle || undefined}
        className="absolute inset-0 w-full h-full rounded-[inherit] bg-zinc-900"
      />
    );
  }

  return (
    <img
      src={candidates[idx]}
      alt={`Tarjeta ${rankInfo.label}`}
      onError={() => {
        if (idx + 1 < candidates.length) {
          setIdx((prev) => prev + 1);
        } else {
          setExhausted(true);
        }
      }}
      className="pointer-events-none select-none block absolute inset-0 w-full h-full object-cover object-center scale-[1.14] rounded-[inherit]"
    />
  );
}

function SeasonalCutsChart({ records }) {
  const byDayMap = new Map();
  const seasonTotals = {
    Invierno: 0,
    Primavera: 0,
    Verano: 0,
    Otoño: 0
  };

  records.forEach((rec) => {
    const d = rec.fechaIso ? new Date(rec.fechaIso) : null;
    const validDate = d && !Number.isNaN(d.getTime());
    const dayKey = validDate ? getLocalDayKey(d) : "Sin fecha";
    const season = validDate ? getSeasonFromDate(d) : "Invierno";
    const cuts = Number(rec.totalCortesHoy || 0);

    seasonTotals[season] = (seasonTotals[season] || 0) + cuts;

    const existing = byDayMap.get(dayKey) || {
      dayKey,
      label: validDate
        ? d.toLocaleDateString("es-MX", { day: "2-digit", month: "short" })
        : dayKey,
      season,
      cuts: 0
    };
    existing.cuts += cuts;
    byDayMap.set(dayKey, existing);
  });

  const topDays = Array.from(byDayMap.values())
    .sort((a, b) => b.cuts - a.cuts)
    .slice(0, 7);

  const maxCuts = Math.max(1, ...topDays.map((x) => x.cuts));
  const bestDay = topDays[0];
  const bestSeason = Object.entries(seasonTotals).sort((a, b) => b[1] - a[1])[0];

  const chartW = 520;
  const chartH = 180;
  const padX = 28;
  const padTop = 22;
  const padBottom = 34;
  const usableH = chartH - padTop - padBottom;
  const barSlot = topDays.length > 0 ? (chartW - padX * 2) / topDays.length : 60;
  const barW = Math.min(48, Math.max(18, barSlot * 0.62));

  return (
    <div className="bg-zinc-950 border border-zinc-800 rounded-2xl p-4 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-extrabold text-amber-400 uppercase tracking-wide">
            Días con más cortes por temporada
          </p>
          <p className="text-[11px] text-zinc-400">
            {bestDay
              ? `Día pico: ${bestDay.label} (${bestDay.cuts} cortes • ${bestDay.season}) • Temporada líder: ${bestSeason[0]}`
              : "Sin registros en este periodo para graficar."}
          </p>
        </div>

        <div className="flex flex-wrap gap-2 text-[10px]">
          {Object.entries(SEASON_COLORS).map(([season, color]) => (
            <span key={season} className="flex items-center gap-1 text-zinc-300">
              <span
                className="inline-block w-2.5 h-2.5 rounded-sm"
                style={{ backgroundColor: color }}
              />
              {season} ({seasonTotals[season] || 0})
            </span>
          ))}
        </div>
      </div>

      {topDays.length === 0 ? (
        <div className="h-36 flex items-center justify-center text-xs text-zinc-500">
          No hay datos de cortes para mostrar en la gráfica.
        </div>
      ) : (
        <div className="w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${chartW} ${chartH}`}
            className="w-full min-w-[340px] h-44"
            role="img"
            aria-label="Gráfica de días con más cortes por temporada"
          >
            {[0, 0.5, 1].map((ratio) => {
              const y = padTop + usableH * (1 - ratio);
              return (
                <line
                  key={ratio}
                  x1={padX}
                  y1={y}
                  x2={chartW - padX}
                  y2={y}
                  stroke="#27272a"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
              );
            })}

            {topDays.map((item, i) => {
              const barH = Math.max(4, (item.cuts / maxCuts) * usableH);
              const x = padX + i * barSlot + (barSlot - barW) / 2;
              const y = padTop + usableH - barH;
              const fill = SEASON_COLORS[item.season] || "#f59e0b";

              return (
                <g key={item.dayKey}>
                  <rect
                    x={x}
                    y={y}
                    width={barW}
                    height={barH}
                    rx="6"
                    fill={fill}
                  />
                  <text
                    x={x + barW / 2}
                    y={y - 6}
                    textAnchor="middle"
                    fill="#f4f4f5"
                    fontSize="11"
                    fontWeight="700"
                  >
                    {item.cuts}
                  </text>
                  <text
                    x={x + barW / 2}
                    y={chartH - 14}
                    textAnchor="middle"
                    fill="#a1a1aa"
                    fontSize="10"
                  >
                    {item.label}
                  </text>
                  <text
                    x={x + barW / 2}
                    y={chartH - 2}
                    textAnchor="middle"
                    fill={fill}
                    fontSize="8.5"
                    fontWeight="600"
                  >
                    {item.season.slice(0, 3)}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      )}
    </div>
  );
}

export default function App() {
  const [themeKey, setThemeKey] = useState("dorado");
  const theme = THEMES[themeKey] || THEMES.dorado;

  const [authLoading, setAuthLoading] = useState(true);
  const [bootError, setBootError] = useState("");
  const [userProfile, setUserProfile] = useState(null);

  const [authMode, setAuthMode] = useState("login");
  const [staffLoginMode, setStaffLoginMode] = useState(false);
  const [name, setName] = useState("");
  const [phoneOrEmail, setPhoneOrEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [formNonce, setFormNonce] = useState(0);
  const [authError, setAuthError] = useState("");
  const [resetNotice, setResetNotice] = useState("");
  const [sendingReset, setSendingReset] = useState(false);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockUntil, setLockUntil] = useState(0);

  const [clientsList, setClientsList] = useState([]);
  const [selectedClientId, setSelectedClientId] = useState("");
  const [barbersList, setBarbersList] = useState([]);
  const [activeBarberId, setActiveBarberId] = useState("");
  const [inventoryList, setInventoryList] = useState([]);
  const [restockAmounts, setRestockAmounts] = useState({});
  const [cashHistory, setCashHistory] = useState([]);
  const [historyPeriod, setHistoryPeriod] = useState("mes"); // dia | semana | mes | anio | all
  const [deletingCashId, setDeletingCashId] = useState("");
  const [showHistory, setShowHistory] = useState(true);
  const [closingDay, setClosingDay] = useState(false);
  const [feedback, setFeedback] = useState("");

  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannerStatus, setScannerStatus] = useState("");
  const qrScannerRef = useRef(null);
  const lastScanRef = useRef({ code: "", time: 0 });
  const clientsRef = useRef([]);
  const stampFnRef = useRef(null);
  const registeringUidRef = useRef("");
  const stampLockRef = useRef(new Set());
  const stampedTodayRef = useRef({ dayKey: getLocalDayKey(), uids: new Set() });

  const [bookingOpen, setBookingOpen] = useState(false);
  const [bookBarber, setBookBarber] = useState("");
  const [bookDate, setBookDate] = useState("");
  const [bookTime, setBookTime] = useState("04:00 PM");

  const currentRole = (userProfile?.rol || "").toLowerCase();
  const canAccess = (roles) => Boolean(userProfile) && roles.includes(currentRole);

  function markClientStampedTodayLocally(uid) {
    const today = getLocalDayKey();
    if (stampedTodayRef.current.dayKey !== today) {
      stampedTodayRef.current = { dayKey: today, uids: new Set() };
    }
    stampedTodayRef.current.uids.add(uid);
  }

  function isBlockedTodayLocally(uid) {
    const today = getLocalDayKey();
    if (stampedTodayRef.current.dayKey !== today) {
      stampedTodayRef.current = { dayKey: today, uids: new Set() };
      return false;
    }
    return stampedTodayRef.current.uids.has(uid);
  }

  function clearClientFormCache() {
    setName("");
    setPhoneOrEmail("");
    setPassword("");
    setConfirmPassword("");
    setFormNonce((prev) => prev + 1);
  }

  useEffect(() => {
    clientsRef.current = clientsList;
  }, [clientsList]);

  useEffect(() => {
    let active = true;
    let unsubUserDoc = null;

    const unsubAuth = onAuthStateChanged(auth, async (firebaseUser) => {
      if (unsubUserDoc) {
        unsubUserDoc();
        unsubUserDoc = null;
      }

      try {
        if (!active) return;
        setBootError("");

        if (!firebaseUser) {
          setUserProfile(null);
          setAuthLoading(false);
          return;
        }

        const userDocRef = doc(db, "usuarios", firebaseUser.uid);
        unsubUserDoc = onSnapshot(
          userDocRef,
          async (snap) => {
            if (!active) return;
            if (snap.exists()) {
              const rawData = snap.data();
              if (rawData.activo === false || rawData.bloqueado === true) {
                await signOut(auth);
                if (!active) return;
                setUserProfile(null);
                setAuthError("Tu cuenta está suspendida. Contacta a la barbería.");
                setAuthLoading(false);
                return;
              }
              const rolNormalizado = (rawData.rol || rawData.Rol || "").toLowerCase();
              setUserProfile({
                uid: firebaseUser.uid,
                ...rawData,
                rol: ["cliente", "barbero", "superadmin"].includes(rolNormalizado)
                  ? rolNormalizado
                  : "cliente"
              });
              setAuthLoading(false);
            } else {
              if (registeringUidRef.current === firebaseUser.uid) {
                return;
              }
              await signOut(auth);
              if (!active) return;
              setUserProfile(null);
              setAuthError("Tu perfil no está registrado en Firestore. Contacta a la barbería.");
              setAuthLoading(false);
            }
          },
          (err) => {
            console.error("Error escuchando perfil:", err);
            if (active) {
              setBootError(`Error de conexión con Firestore: ${err.message}`);
              setAuthLoading(false);
            }
          }
        );
      } catch (err) {
        console.error("Error al iniciar sesión:", err);
        if (active) {
          setBootError(`Error de conexión con Firebase: ${err.message}`);
          setAuthLoading(false);
        }
      }
    });

    return () => {
      active = false;
      if (unsubUserDoc) unsubUserDoc();
      unsubAuth();
    };
  }, []);

  useEffect(() => {
    if (!userProfile) {
      return;
    }

    const unsubBarbers = onSnapshot(
      collection(db, "barberos"),
      (snap) => {
        const barbers = [];
        snap.forEach((d) => {
          const data = d.data();
          if (data.nombre) {
            barbers.push({ id: d.id, ...data });
          }
        });
        setBarbersList(barbers);

        if (barbers.length > 0) {
          setBookBarber((prev) => prev || barbers[0].nombre);

          if (currentRole === "barbero" || currentRole === "superadmin") {
            const matchByDocId = barbers.find((b) => b.id === userProfile.uid);
            const matchByFieldUid = barbers.find((b) => b.uid === userProfile.uid);
            const matchByEmail =
              userProfile.correo &&
              barbers.find(
                (b) => (b.correo || "").toLowerCase() === userProfile.correo.toLowerCase()
              );
            const matchByName =
              userProfile.nombre &&
              barbers.find(
                (b) => (b.nombre || "").toLowerCase() === userProfile.nombre.toLowerCase()
              );

            if (currentRole === "barbero") {
              const assigned = matchByDocId || matchByFieldUid || matchByEmail || matchByName;
              if (assigned) {
                setActiveBarberId(assigned.id);
              } else {
                setActiveBarberId("");
                setFeedback(
                  `No se encontró un documento en barberos con tu ID (${userProfile.uid}).`
                );
              }
            } else {
              setActiveBarberId((prev) => {
                const stillExists = barbers.some((b) => b.id === prev);
                return stillExists ? prev : matchByDocId ? matchByDocId.id : barbers[0].id;
              });
            }
          }
        }
      },
      (err) => {
        console.error("Error en snapshot barberos:", err);
      }
    );

    if (!canAccess(["barbero", "superadmin"])) {
      return () => {
        unsubBarbers();
      };
    }

    const unsubUsers = onSnapshot(
      collection(db, "usuarios"),
      (snap) => {
        const clients = [];
        snap.forEach((d) => {
          const data = d.data();
          const rol = (data.rol || data.Rol || "").toLowerCase();
          if (rol === "cliente") {
            clients.push({ uid: d.id, ...data });
          }
        });
        setClientsList(clients);
        if (clients.length > 0) {
          setSelectedClientId((prev) => prev || clients[0].uid);
        }
      },
      (err) => {
        console.error("Error en snapshot usuarios:", err);
      }
    );

    const unsubProds = onSnapshot(
      collection(db, "productos"),
      (snap) => {
        const prods = [];
        snap.forEach((d) => prods.push({ id: d.id, ...d.data() }));
        setInventoryList(prods);
      },
      (err) => {
        console.error("Error en snapshot productos:", err);
      }
    );

    let unsubHistory = null;
    if (canAccess(["superadmin"])) {
      unsubHistory = onSnapshot(
        collection(db, "cortes_caja"),
        (snap) => {
          const records = [];
          snap.forEach((d) => records.push({ id: d.id, ...d.data() }));
          records.sort((a, b) => (b.fechaIso || "").localeCompare(a.fechaIso || ""));
          setCashHistory(records);
        },
        (err) => {
          console.error("Error en snapshot cortes_caja:", err);
        }
      );
    }

    return () => {
      unsubBarbers();
      unsubUsers();
      unsubProds();
      if (unsubHistory) unsubHistory();
    };
  }, [userProfile, currentRole]);

  async function handleAuthSubmit(e) {
    e.preventDefault();
    setAuthError("");
    setResetNotice("");

    const now = Date.now();
    if (lockUntil > now) {
      const secs = Math.ceil((lockUntil - now) / 1000);
      setAuthError(`Acceso bloqueado temporalmente por intentos fallidos. Espera ${secs}s.`);
      return;
    }

    const isRegister = !staffLoginMode && authMode === "register";
    const pwdError = validatePasswordStrict(password, isRegister);
    if (pwdError) {
      setAuthError(pwdError);
      return;
    }

    if (isRegister && password !== confirmPassword) {
      setAuthError("Las contraseñas no coinciden. Vuelve a escribirla para confirmar.");
      return;
    }

    try {
      if (staffLoginMode) {
        const cleanEmail = phoneOrEmail.trim().toLowerCase();
        if (!isValidEmailStrict(cleanEmail)) {
          setAuthError("Ingresa un correo válido para Barbero / Superadmin.");
          return;
        }
        await signInWithEmailAndPassword(auth, cleanEmail, password);
      } else {
        const phone10 = normalizePhone10(phoneOrEmail);
        if (phone10.length !== 10) {
          setAuthError("Ingresa un número de teléfono válido de 10 dígitos.");
          return;
        }
        const email = phoneToAuthEmail(phone10);

        if (isRegister) {
          const cleanName = name.trim();
          if (cleanName.length < 2) {
            setAuthError("Escribe tu nombre completo para crear tu tarjeta.");
            return;
          }
          const cred = await createUserWithEmailAndPassword(auth, email, password);
          registeringUidRef.current = cred.user.uid;
          try {
            const newProfile = {
              rol: "cliente",
              activo: true,
              nombre: cleanName,
              telefono: phone10,
              cardNumber: generateCardNumber(phone10),
              cuts: 0,
              ciclosCompletados: 0,
              rango: "normal",
              facialGratisDisponible: false,
              ultimoCorte: null
            };
            await setDoc(doc(db, "usuarios", cred.user.uid), newProfile);
            clearClientFormCache();
          } finally {
            registeringUidRef.current = "";
          }
        } else {
          await signInWithEmailAndPassword(auth, email, password);
          clearClientFormCache();
        }
      }

      setFailedAttempts(0);
      setLockUntil(0);
      setPassword("");
      setConfirmPassword("");
    } catch (err) {
      console.error("Error en auth:", err);
      const nextAttempts = failedAttempts + 1;
      setFailedAttempts(nextAttempts);
      if (nextAttempts >= MAX_LOGIN_ATTEMPTS) {
        setLockUntil(Date.now() + LOCKOUT_MS);
        setFailedAttempts(0);
        setAuthError("Demasiados intentos fallidos. Espera 60 segundos para volver a intentar.");
        return;
      }
      setAuthError(mapAuthError(err));
    }
  }

  async function handlePasswordReset() {
    setAuthError("");
    setResetNotice("");
    const target = phoneOrEmail.trim().toLowerCase();

    if (!staffLoginMode || !isValidEmailStrict(target)) {
      setAuthError(
        "La recuperación automática por correo aplica para cuentas con correo asignado (Barbero / Superadmin). Si eres cliente con teléfono y olvidaste tu clave, contacta a la barbería por WhatsApp."
      );
      return;
    }

    try {
      setSendingReset(true);
      await sendPasswordResetEmail(auth, target);
      setResetNotice(
        `Se envió un enlace para restablecer tu contraseña a ${target}. Revisa tu bandeja de entrada o spam.`
      );
    } catch (err) {
      console.error("Error enviando recuperación:", err);
      setAuthError(mapAuthError(err));
    } finally {
      setSendingReset(false);
    }
  }

  async function handleLogout() {
    await stopQrScanner();
    setScannerOpen(false);
    setBookingOpen(false);
    setFeedback("");
    setAuthError("");
    clearClientFormCache();
    await signOut(auth);
    setUserProfile(null);
    setBarbersList([]);
    setCashHistory([]);
  }

  async function addBarberEarnings(cutsDelta, revenueDelta) {
    if (!canAccess(["barbero", "superadmin"])) return false;
    if (!activeBarberId) {
      setFeedback("Aviso: no hay un documento de barbero seleccionado o vinculado para sumar.");
      return false;
    }
    const barberRef = doc(db, "barberos", activeBarberId);
    const updates = {};
    if (cutsDelta) updates.cortesHoy = increment(cutsDelta);
    if (revenueDelta) updates.ingresosHoy = increment(revenueDelta);

    await updateDoc(barberRef, updates);
    return true;
  }

  async function stampSpecificClient(client, origin = "manual") {
    if (!canAccess(["barbero", "superadmin"]) || !client) return;
    setSelectedClientId(client.uid);

    const prefix = origin === "qr" ? "[QR] " : "";
    if (stampLockRef.current.has(client.uid)) {
      return;
    }
    if (hasStampedToday(client) || isBlockedTodayLocally(client.uid)) {
      const msg = `${prefix}${client.nombre} (${client.cardNumber}) ya recibió su sello de hoy. Solo se permite 1 escaneo/sello por día.`;
      setFeedback(msg);
      return msg;
    }

    stampLockRef.current.add(client.uid);
    try {
      const clientRef = doc(db, "usuarios", client.uid);
      const nowIso = new Date().toISOString();

      const currentCycles = client.ciclosCompletados || 0;
      const prevRank = normalizeRank(client.rango, currentCycles);
      const target = getRewardTarget(prevRank, currentCycles);
      const currentCuts = client.cuts || 0;

      if (client.facialGratisDisponible || currentCuts >= target) {
        const nextCycles = currentCycles + 1;
        const nextRank = getNextRankOnCycleComplete(prevRank, nextCycles);

        await updateDoc(clientRef, {
          cuts: 0,
          ciclosCompletados: nextCycles,
          rango: nextRank,
          facialGratisDisponible: false,
          ultimoCorte: nowIso
        });
        markClientStampedTodayLocally(client.uid);

        const rankUpMsg =
          nextRank !== prevRank
            ? ` ¡Subió de rango a ${RANK_CONFIG[nextRank].label}!`
            : "";

        const msg = `${prefix}Facial gratis canjeado para ${client.nombre} (${client.cardNumber}). Tarjeta reiniciada a 0/${getRewardTarget(nextRank, nextCycles)}.${rankUpMsg}`;
        setFeedback(msg);
        return msg;
      }

      const nextCuts = currentCuts + 1;
      const unlockedReward = nextCuts >= target;

      await updateDoc(clientRef, {
        cuts: nextCuts,
        facialGratisDisponible: unlockedReward,
        ultimoCorte: nowIso
      });
      markClientStampedTodayLocally(client.uid);
      await addBarberEarnings(1, 150);

      const msg = unlockedReward
        ? `${prefix}¡${target}/${target} cortes! ${client.nombre} desbloqueó un facial gratis.`
        : `${prefix}+1 sello agregado a ${client.nombre} (${nextCuts}/${target}).`;
      setFeedback(msg);
      return msg;
    } finally {
      stampLockRef.current.delete(client.uid);
    }
  }

  stampFnRef.current = stampSpecificClient;

  async function handleStampClient() {
    if (!canAccess(["barbero", "superadmin"])) return;
    setFeedback("");
    const client = clientsList.find((c) => c.uid === selectedClientId);
    if (!client) return;
    await stampSpecificClient(client, "manual");
  }

  async function processScannedCode(rawValue) {
    if (!canAccess(["barbero", "superadmin"])) return;
    const cleanCode = (rawValue || "").trim().toUpperCase();
    if (!cleanCode) return;

    const now = Date.now();
    if (lastScanRef.current.code === cleanCode && now - lastScanRef.current.time < 3000) {
      return;
    }
    lastScanRef.current = { code: cleanCode, time: now };

    const foundClient = clientsRef.current.find(
      (c) => (c.cardNumber || "").trim().toUpperCase() === cleanCode
    );

    if (!foundClient) {
      setScannerStatus(`QR no reconocido: "${cleanCode}".`);
      return;
    }

    if (hasStampedToday(foundClient) || isBlockedTodayLocally(foundClient.uid)) {
      const msg = `[QR] ${foundClient.nombre} ya tiene sello hoy (1 por día).`;
      setScannerStatus(msg);
      setFeedback(msg);
      return;
    }

    setScannerStatus(`QR detectado (${foundClient.nombre}). Marcando visita...`);
    const resultMsg = await stampFnRef.current(foundClient, "qr");
    setScannerStatus(resultMsg || "Visita marcada.");
  }

  async function stopQrScanner() {
    const inst = qrScannerRef.current;
    if (inst) {
      try {
        if (inst.isScanning) {
          await inst.stop();
        }
        await inst.clear();
      } catch (err) {
        console.warn("Limpieza de cámara:", err);
      }
      qrScannerRef.current = null;
    }
  }

  useEffect(() => {
    if (!scannerOpen || !canAccess(["barbero", "superadmin"])) {
      stopQrScanner();
      if (scannerOpen) setScannerOpen(false);
      return;
    }

    let cancelled = false;
    setScannerStatus("Abriendo cámara... Acerca el QR del cliente.");

    const timer = setTimeout(async () => {
      if (cancelled) return;
      try {
        const html5Qr = new Html5Qrcode("elite-qr-reader");
        qrScannerRef.current = html5Qr;

        await html5Qr.start(
          { facingMode: "environment" },
          { fps: 10, qrbox: { width: 220, height: 220 } },
          (decodedText) => {
            if (!cancelled) {
              processScannedCode(decodedText);
            }
          },
          () => {}
        );
      } catch (err) {
        console.error("Error de cámara:", err);
        if (!cancelled) {
          setScannerStatus("No se pudo iniciar la cámara. Revisa permisos o usa HTTPS.");
        }
      }
    }, 120);

    return () => {
      cancelled = true;
      clearTimeout(timer);
      stopQrScanner();
    };
  }, [scannerOpen, currentRole]);

  async function handleSellProduct(prodId) {
    if (!canAccess(["barbero", "superadmin"])) return;
    setFeedback("");
    const prod = inventoryList.find((p) => p.id === prodId);
    if (!prod || (prod.stock || 0) <= 0) return;

    const nextStock = (prod.stock || 0) - 1;
    await updateDoc(doc(db, "productos", prod.id), { stock: nextStock });

    const precio = prod.precio || 0;
    await addBarberEarnings(0, precio);
    setFeedback(`Vendido: ${prod.nombre} ($${precio}). Quedan ${nextStock} piezas en almacén.`);
  }

  async function handleRestockProduct(prod, qty) {
    if (!canAccess(["superadmin"])) {
      setFeedback("Solo Superadmin puede reponer stock en el inventario.");
      return;
    }
    const amount = parseInt(qty, 10);
    if (!prod || isNaN(amount) || amount <= 0) return;

    setFeedback("");
    await updateDoc(doc(db, "productos", prod.id), {
      stock: increment(amount)
    });
    setRestockAmounts((prev) => ({ ...prev, [prod.id]: "" }));
    setFeedback(
      `Stock repuesto: +${amount} de "${prod.nombre}" (ahora tendrá ${(prod.stock || 0) + amount} piezas).`
    );
  }

  async function handleDeleteCashRecord(record) {
    if (!canAccess(["superadmin"]) || !record?.id || deletingCashId) return;
    const confirmed = window.confirm(
      `¿Eliminar el corte de caja del ${formatCloseDate(record.fechaIso)} ($${record.gananciaBarberiaDia || 0})? Esta acción quitará el registro.`
    );
    if (!confirmed) return;

    try {
      setDeletingCashId(record.id);
      setFeedback("");
      await deleteDoc(doc(db, "cortes_caja", record.id));
      setFeedback("Registro de corte de caja eliminado.");
    } catch (err) {
      console.error("Error eliminando corte de caja:", err);
      setFeedback(`No se pudo eliminar el registro: ${err.message}`);
    } finally {
      setDeletingCashId("");
    }
  }

  async function handleDailyCashClose(summary) {
    if (!canAccess(["superadmin"]) || barbersList.length === 0 || closingDay) return;

    const confirmed = window.confirm(
      `¿Confirmas realizar el corte de caja diario?\n\nCortes totales: ${summary.totalCortesHoy}\nCaja total: $${summary.totalGeneralDia}\nComisiones barberos: $${summary.totalComisiones}\nGanancia barbería: $${summary.gananciaBarberiaDia}\n\nSe guardará en el historial y se reiniciarán en 0 los contadores del día.`
    );
    if (!confirmed) return;

    try {
      setClosingDay(true);
      setFeedback("");
      const nowIso = new Date().toISOString();
      const batch = writeBatch(db);

      const historyRef = doc(collection(db, "cortes_caja"));
      batch.set(historyRef, {
        fechaIso: nowIso,
        temporada: getSeasonFromDate(nowIso),
        cerradoPor: userProfile.nombre || userProfile.correo || "Superadmin",
        totalCortesHoy: summary.totalCortesHoy,
        totalGeneralDia: summary.totalGeneralDia,
        totalComisiones: summary.totalComisiones,
        gananciaBarberiaDia: summary.gananciaBarberiaDia,
        detalleBarberos: summary.detalleBarberos
      });

      barbersList.forEach((b) => {
        batch.update(doc(db, "barberos", b.id), {
          cortesHoy: 0,
          ingresosHoy: 0,
          ultimoCorteCaja: nowIso
        });
      });

      await batch.commit();
      setFeedback(
        `Corte de caja guardado en historial. Ganancia barbería: $${summary.gananciaBarberiaDia} • Comisiones: $${summary.totalComisiones}. Contadores del día en 0.`
      );
    } catch (err) {
      console.error("Error en corte de caja:", err);
      setFeedback(`Error al hacer el corte de caja: ${err.message}`);
    } finally {
      setClosingDay(false);
    }
  }

  function sendWhatsAppBooking(e) {
    e.preventDefault();
    if (!canAccess(["cliente"])) return;
    const chosenBarber = bookBarber || (barbersList[0]?.nombre ?? "Barbero disponible");
    const msg = encodeURIComponent(
      `Hola Barbería y Studio Élite, soy ${userProfile.nombre} (Tarjeta ${userProfile.cardNumber}). Quiero agendar cita con ${chosenBarber} el ${bookDate} a las ${bookTime}.`
    );
    setBookingOpen(false);
    window.open(`https://wa.me/522271110302?text=${msg}`, "_blank");
  }

  if (authLoading) {
    return (
      <div className="min-h-screen bg-zinc-950 text-zinc-200 flex flex-col items-center justify-center p-4 text-center">
        <img
          src="/logo-elite.jpg"
          alt="Logo Barbería y Studio Élite"
          className="w-16 h-16 rounded-2xl object-cover border border-amber-500/40 mb-3"
        />
        <p className="text-sm font-semibold text-amber-400">Cargando Barbería y Studio Élite...</p>
        <p className="text-xs text-zinc-500 mt-1">Conectando con Firebase...</p>
      </div>
    );
  }

  const eliteId = (userProfile?.cardNumber || "ELITE-0000-0000").toUpperCase();
  const formattedCardNumber = eliteId.replace(/-/g, "  ");
  const clientCycles = userProfile?.ciclosCompletados || 0;
  const clientRankKey = normalizeRank(userProfile?.rango, clientCycles);
  const rankInfo = RANK_CONFIG[clientRankKey] || RANK_CONFIG.normal;
  const rewardTarget = rankInfo.target;
  const clientCuts = userProfile?.cuts || 0;
  const hasFreeFacial = Boolean(userProfile?.facialGratisDisponible) || clientCuts >= rewardTarget;

  const nowDate = new Date();
  const filteredCashHistory = cashHistory.filter((item) =>
    matchesPeriod(item.fechaIso, historyPeriod, nowDate)
  );
  const periodTotals = filteredCashHistory.reduce(
    (acc, item) => {
      acc.cortes += Number(item.totalCortesHoy || 0);
      acc.caja += Number(item.totalGeneralDia || 0);
      acc.comisiones += Number(item.totalComisiones || 0);
      acc.barberia += Number(item.gananciaBarberiaDia || 0);
      return acc;
    },
    { cortes: 0, caja: 0, comisiones: 0, barberia: 0 }
  );

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 pb-14">
      <header className="sticky top-0 z-30 bg-zinc-950/90 backdrop-blur border-b border-zinc-800 px-4 py-3">
        <div className="max-w-xl mx-auto flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <img
              src="/logo-elite.jpg"
              alt="Logo Barbería y Studio Élite"
              className={`w-9 h-9 rounded-xl object-cover border ${theme.borderCard}`}
            />
            <span className={`font-extrabold tracking-wide text-sm sm:text-base ${theme.accentText}`}>
              BARBERÍA Y STUDIO ÉLITE
            </span>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={themeKey}
              onChange={(e) => setThemeKey(e.target.value)}
              className="bg-zinc-900 border border-zinc-700 rounded-lg px-2 py-1 text-xs text-zinc-200"
            >
              {Object.entries(THEMES).map(([k, t]) => (
                <option key={k} value={k}>
                  Color: {t.label}
                </option>
              ))}
            </select>

            {userProfile && (
              <button
                onClick={handleLogout}
                className="px-2.5 py-1 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-xs text-zinc-300"
              >
                Salir
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="max-w-xl mx-auto px-4 pt-6">
        {bootError && (
          <div className="mb-4 bg-red-500/15 border border-red-500/40 text-red-300 text-xs rounded-2xl p-3.5">
            {bootError}
          </div>
        )}

        {!userProfile ? (
          <div className={`rounded-3xl bg-zinc-900 border ${theme.borderCard} p-6 space-y-4`}>
            <div className="flex flex-col items-center text-center pt-1">
              <img
                src="/logo-elite.jpg"
                alt="Logo Barbería y Studio Élite"
                className={`w-24 h-24 rounded-2xl object-cover border-2 ${theme.borderCard} shadow-lg mb-2`}
              />
              <p className={`text-[11px] font-extrabold uppercase tracking-widest ${theme.accentText}`}>
                BARBERÍA Y STUDIO ÉLITE
              </p>
            </div>

            <h1 className="text-xl font-extrabold text-white">
              {staffLoginMode
                ? "Acceso Barbero / Superadmin"
                : authMode === "login"
                ? "Inicia sesión en tu Tarjeta"
                : "Crea tu Tarjeta VIP"}
            </h1>

            {authError && (
              <p className="text-xs text-red-400 bg-red-500/10 border border-red-500/30 rounded-xl p-2.5">
                {authError}
              </p>
            )}

            {resetNotice && (
              <p className="text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/30 rounded-xl p-2.5">
                {resetNotice}
              </p>
            )}

            <form
              key={`${staffLoginMode ? "staff" : "client"}-${authMode}-${formNonce}`}
              onSubmit={handleAuthSubmit}
              autoComplete="off"
              className="space-y-3"
            >
              {!staffLoginMode && authMode === "register" && (
                <input
                  type="text"
                  name={`elite_name_${formNonce}`}
                  placeholder="Tu nombre completo"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="off"
                  required
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm text-white"
                />
              )}

              <input
                type={staffLoginMode ? "email" : "tel"}
                name={`elite_id_${formNonce}`}
                placeholder={staffLoginMode ? "Correo asignado" : "Número de teléfono (10 dígitos)"}
                value={phoneOrEmail}
                onChange={(e) => setPhoneOrEmail(e.target.value)}
                autoComplete={staffLoginMode ? "email" : "off"}
                required
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm text-white"
              />

              <input
                type="password"
                name={`elite_pwd_${formNonce}`}
                placeholder={
                  !staffLoginMode && authMode === "register"
                    ? "Contraseña (mín. 8 caracteres, letras y números)"
                    : "Contraseña"
                }
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete={!staffLoginMode ? "new-password" : "current-password"}
                required
                className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm text-white"
              />

              {!staffLoginMode && authMode === "register" && (
                <input
                  type="password"
                  name={`elite_pwd_confirm_${formNonce}`}
                  placeholder="Vuelve a escribir tu contraseña"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  autoComplete="new-password"
                  required
                  className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3.5 py-2.5 text-sm text-white"
                />
              )}

              {(staffLoginMode || authMode === "login") && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={sendingReset}
                    onClick={handlePasswordReset}
                    className="text-xs text-zinc-400 hover:text-white underline disabled:opacity-50"
                  >
                    {sendingReset ? "Enviando enlace..." : "¿Olvidaste tu contraseña?"}
                  </button>
                </div>
              )}

              <button
                type="submit"
                className={`w-full py-3 rounded-xl font-extrabold text-sm transition ${theme.accentBg}`}
              >
                {staffLoginMode
                  ? "Entrar"
                  : authMode === "login"
                  ? "Ver mi Tarjeta"
                  : "Obtener mi Tarjeta"}
              </button>
            </form>

            <div className="pt-3 border-t border-zinc-800 flex items-center justify-between text-xs text-zinc-400">
              {!staffLoginMode ? (
                <button
                  type="button"
                  onClick={() => {
                    setAuthError("");
                    setResetNotice("");
                    clearClientFormCache();
                    setAuthMode(authMode === "login" ? "register" : "login");
                  }}
                  className="underline hover:text-white"
                >
                  {authMode === "login" ? "¿No tienes tarjeta? Regístrate" : "Ya tengo tarjeta, iniciar sesión"}
                </button>
              ) : (
                <span />
              )}

              <button
                type="button"
                onClick={() => {
                  setAuthError("");
                  setResetNotice("");
                  clearClientFormCache();
                  setStaffLoginMode(!staffLoginMode);
                }}
                className="underline hover:text-white"
              >
                {staffLoginMode ? "Soy cliente" : "Acceso barbero / superadmin"}
              </button>
            </div>
          </div>
        ) : canAccess(["cliente"]) ? (
          <div className="space-y-5">
            <div className="rounded-[2rem] bg-zinc-900 border border-zinc-800 p-5 sm:p-6 shadow-2xl space-y-6">
              <div
                className={`relative overflow-hidden aspect-[1.6/1] w-full rounded-2xl border-2 ${rankInfo.borderCard} shadow-2xl`}
              >
                <CardBackgroundImage rankInfo={rankInfo} />
                <div className="pointer-events-none absolute inset-0 rounded-[inherit] bg-gradient-to-t from-black/65 via-black/10 to-black/30" />

                <div className="relative z-10 h-full p-5 flex flex-col justify-between">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-extrabold tracking-widest uppercase text-white/95 drop-shadow">
                      Studio Élite
                    </span>
                    <span
                      className={`text-[10px] font-black tracking-wider px-2.5 py-1 rounded-full border shrink-0 ${rankInfo.badgeClass}`}
                    >
                      {rankInfo.badge}
                    </span>
                  </div>

                  <div className="my-auto">
                    <p className="font-mono text-lg sm:text-xl font-bold tracking-[0.16em] text-white drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)] whitespace-nowrap overflow-x-auto">
                      {formattedCardNumber}
                    </p>
                  </div>

                  <div
                    className={`flex items-end justify-between gap-2 text-[11px] drop-shadow ${rankInfo.footerTextClass}`}
                  >
                    <div className="min-w-0">
                      <p className="text-[9px] opacity-80">Cliente</p>
                      <p className="font-semibold truncate max-w-[100px] sm:max-w-[130px]">
                        {userProfile.nombre || "Cliente Élite"}
                      </p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-[9px] opacity-80">Teléfono</p>
                      <p className="font-mono font-semibold truncate">
                        {userProfile.telefono || "—"}
                      </p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-[9px] opacity-80">ID Cliente</p>
                      <p className="font-mono font-semibold truncate">
                        {eliteId}
                      </p>
                    </div>
                    <span className={`font-black italic tracking-widest text-sm shrink-0 ${rankInfo.accentText}`}>
                      {rankInfo.badge}
                    </span>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <div className="space-y-0.5">
                  <p className={`text-xs font-extrabold ${rankInfo.accentText}`}>
                    {rankInfo.label} • {clientCycles} ciclo(s)
                  </p>
                  <p className="text-xs text-zinc-300">{rankInfo.benefit}</p>
                </div>
                <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-zinc-800 text-zinc-200 shrink-0 ml-2">
                  {clientCuts} / {rewardTarget}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-3">
                {Array.from({ length: rewardTarget }, (_, idx) => idx + 1).map((slot) => {
                  const isRewardSlot = slot === rewardTarget;
                  const active = isRewardSlot ? hasFreeFacial : slot <= clientCuts;
                  return (
                    <div
                      key={slot}
                      className={`rounded-2xl p-3.5 text-center border transition ${
                        isRewardSlot
                          ? active
                            ? "bg-emerald-500 text-zinc-950 border-emerald-400 font-extrabold"
                            : "bg-zinc-950 border-dashed border-emerald-500/40 text-emerald-400"
                          : active
                          ? `${theme.stampActive} border-transparent font-bold`
                          : "bg-zinc-950 border-zinc-800 text-zinc-500"
                      }`}
                    >
                      <i className={`fa-solid ${isRewardSlot ? "fa-spa" : "fa-scissors"} text-lg`}></i>
                      <p className="text-[11px] mt-1">
                        {isRewardSlot ? "Facial Gratis" : `Corte #${slot}`}
                      </p>
                    </div>
                  );
                })}
              </div>

              <div className="pt-4 border-t border-zinc-800 flex flex-col items-center">
                <div className="bg-white p-3 rounded-2xl">
                  <QRCodeCanvas value={eliteId} size={140} />
                </div>
                <p className="text-xs text-zinc-400 mt-2.5">Muestra este QR al pagar para sumar tu corte</p>
              </div>
            </div>

            <button
              onClick={() => {
                setBookDate(new Date().toISOString().split("T")[0]);
                if (!bookBarber && barbersList.length > 0) {
                  setBookBarber(barbersList[0].nombre);
                }
                setBookingOpen(true);
              }}
              className={`w-full py-3.5 rounded-2xl font-extrabold text-sm flex items-center justify-center gap-2 transition ${theme.accentBg}`}
            >
              <i className="fa-brands fa-whatsapp text-lg"></i> Agendar Cita con Barbero
            </button>
          </div>
        ) : canAccess(["barbero", "superadmin"]) ? (
          <div className="space-y-5">
            {feedback && (
              <div className="bg-zinc-900 border border-emerald-500/40 text-emerald-300 text-xs rounded-2xl p-3.5">
                {feedback}
              </div>
            )}

            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-bold text-sm text-white">Sellar Corte / Canjear Facial Gratis</h2>
                <button
                  type="button"
                  onClick={() => {
                    setScannerStatus("");
                    setScannerOpen(true);
                  }}
                  className={`px-3 py-1.5 rounded-xl text-xs font-extrabold flex items-center gap-1.5 ${theme.accentBg}`}
                >
                  <i className="fa-solid fa-qrcode"></i> Escanear QR
                </button>
              </div>

              <div className="flex gap-2">
                <select
                  value={selectedClientId}
                  onChange={(e) => setSelectedClientId(e.target.value)}
                  className="flex-1 bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-xs text-white"
                >
                  {clientsList.map((c) => {
                    const cycles = c.ciclosCompletados || 0;
                    const rankKey = normalizeRank(c.rango, cycles);
                    const cfg = RANK_CONFIG[rankKey] || RANK_CONFIG.normal;
                    return (
                      <option key={c.uid} value={c.uid}>
                        {c.cardNumber} — {c.nombre} [{cfg.badge}] ({c.cuts || 0}/{cfg.target})
                      </option>
                    );
                  })}
                </select>
                <button
                  onClick={handleStampClient}
                  className="px-4 py-2 rounded-xl text-xs font-extrabold shrink-0 bg-zinc-800 hover:bg-zinc-700 text-white"
                >
                  Sellar
                </button>
              </div>
            </div>

            <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="font-bold text-sm text-white">Inventario y Venta de Productos</h2>
                {canAccess(["superadmin"]) && (
                  <span className="text-[11px] text-emerald-400 font-semibold">
                    Reposición habilitada
                  </span>
                )}
              </div>

              {inventoryList.length === 0 ? (
                <p className="text-xs text-zinc-400">Agrega productos en la colección `productos` de Firestore.</p>
              ) : (
                <div className="space-y-2.5">
                  {inventoryList.map((p) => {
                    const lowStock = (p.stock || 0) <= (p.stockMinimo ?? 2);
                    const customQty = restockAmounts[p.id] ?? "";
                    return (
                      <div
                        key={p.id}
                        className="bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-xs space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div>
                            <p className="font-semibold text-white">{p.nombre}</p>
                            <p className={lowStock ? "text-red-400 font-bold" : "text-zinc-400"}>
                              Stock: {p.stock || 0} {lowStock ? "• ¡Reponer!" : ""}
                            </p>
                          </div>
                          <button
                            onClick={() => handleSellProduct(p.id)}
                            disabled={(p.stock || 0) <= 0}
                            className="px-3 py-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 disabled:opacity-40 text-zinc-100 font-semibold shrink-0"
                          >
                            Vender (${p.precio || 0})
                          </button>
                        </div>

                        {canAccess(["superadmin"]) && (
                          <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-zinc-800/80">
                            <span className="text-[11px] text-zinc-400 mr-1">Subir stock:</span>
                            <button
                              type="button"
                              onClick={() => handleRestockProduct(p, 1)}
                              className="px-2 py-1 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 font-bold"
                            >
                              +1
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRestockProduct(p, 5)}
                              className="px-2 py-1 rounded-md bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/40 text-emerald-300 font-bold"
                            >
                              +5
                            </button>
                            <input
                              type="number"
                              min="1"
                              placeholder="Cant."
                              value={customQty}
                              onChange={(e) =>
                                setRestockAmounts((prev) => ({ ...prev, [p.id]: e.target.value }))
                              }
                              className="w-16 bg-zinc-900 border border-zinc-700 rounded-md px-2 py-1 text-xs text-white"
                            />
                            <button
                              type="button"
                              onClick={() => handleRestockProduct(p, customQty)}
                              className="px-2.5 py-1 rounded-md bg-zinc-800 hover:bg-zinc-700 text-zinc-200 font-semibold"
                            >
                              Agregar
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {canAccess(["superadmin"]) && (() => {
              const totals = barbersList.reduce(
                (acc, b) => {
                  const cortes = b.cortesHoy || 0;
                  const totalDia = b.ingresosHoy || 0;
                  const pct = b.comisionPorcentaje ?? 50;
                  const comisionBarbero = Math.round(totalDia * (pct / 100));
                  const quedaBarberia = totalDia - comisionBarbero;

                  acc.totalCortesHoy += cortes;
                  acc.totalGeneralDia += totalDia;
                  acc.totalComisiones += comisionBarbero;
                  acc.gananciaBarberiaDia += quedaBarberia;
                  acc.detalleBarberos.push({
                    id: b.id,
                    nombre: b.nombre,
                    cortesHoy: cortes,
                    ingresosHoy: totalDia,
                    comisionPorcentaje: pct,
                    comisionBarbero,
                    quedaBarberia
                  });
                  return acc;
                },
                {
                  totalCortesHoy: 0,
                  totalGeneralDia: 0,
                  totalComisiones: 0,
                  gananciaBarberiaDia: 0,
                  detalleBarberos: []
                }
              );

              return (
                <div className="space-y-5">
                  <div className="bg-zinc-900 border border-amber-500/30 rounded-2xl p-5 space-y-4">
                    <h2 className="font-bold text-sm text-amber-400">Administración: Corte y Comisiones</h2>

                    {barbersList.length > 0 && (
                      <div>
                        <label className="text-xs text-zinc-400 block mb-1">Asignar corte/venta a barbero:</label>
                        <select
                          value={activeBarberId}
                          onChange={(e) => setActiveBarberId(e.target.value)}
                          className="w-full bg-zinc-950 border border-zinc-700 rounded-xl px-3 py-2 text-xs text-white"
                        >
                          {barbersList.map((b) => (
                            <option key={b.id} value={b.id}>
                              {b.nombre}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div className="space-y-2.5">
                      {barbersList.map((b) => {
                        const totalDia = b.ingresosHoy || 0;
                        const pct = b.comisionPorcentaje ?? 50;
                        const comisionBarbero = Math.round(totalDia * (pct / 100));
                        const quedaBarberia = totalDia - comisionBarbero;

                        return (
                          <div
                            key={b.id}
                            className="bg-zinc-950 border border-zinc-800 rounded-xl p-3.5 text-xs space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <BarberAvatar barber={b} sizeClass="w-10 h-10" theme={theme} />
                                <p className="font-bold text-white text-sm truncate">{b.nombre}</p>
                              </div>
                              <span className="text-zinc-400 shrink-0">Cortes hoy: {b.cortesHoy || 0}</span>
                            </div>

                            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-zinc-800/80">
                              <div>
                                <p className="text-[10px] text-zinc-400">Total del día</p>
                                <p className="font-bold text-white">${totalDia}</p>
                              </div>
                              <div>
                                <p className="text-[10px] text-zinc-400">Comisión ({pct}%)</p>
                                <p className={`font-bold ${theme.accentText}`}>${comisionBarbero}</p>
                              </div>
                              <div>
                                <p className="text-[10px] text-zinc-400">Queda en barbería</p>
                                <p className="font-bold text-emerald-400">${quedaBarberia}</p>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    <div className="bg-zinc-950 border border-emerald-500/35 rounded-2xl p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <p className="text-xs font-extrabold text-emerald-400 uppercase tracking-wide">
                            Corte de caja diario • Ganancia barbería
                          </p>
                          <p className="text-[11px] text-zinc-400">
                            {totals.totalCortesHoy} cortes • Caja: ${totals.totalGeneralDia} • Comisiones: ${totals.totalComisiones}
                          </p>
                        </div>
                        <p className="text-xl font-black text-emerald-400">${totals.gananciaBarberiaDia}</p>
                      </div>

                      <button
                        type="button"
                        onClick={() => handleDailyCashClose(totals)}
                        disabled={closingDay || barbersList.length === 0}
                        className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-zinc-950 font-extrabold text-xs transition"
                      >
                        {closingDay ? "Cerrando caja..." : "Realizar Corte de Caja Diario"}
                      </button>
                    </div>
                  </div>

                  <div className="bg-zinc-900 border border-zinc-800 rounded-2xl p-5 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="font-bold text-sm text-white">
                        Historial de Cortes de Caja ({filteredCashHistory.length})
                      </h2>

                      <div className="flex items-center gap-2">
                        <select
                          aria-label="Ver cortes de caja por periodo"
                          value={historyPeriod}
                          onChange={(e) => setHistoryPeriod(e.target.value)}
                          className="bg-zinc-950 border border-zinc-700 rounded-lg px-2.5 py-1 text-xs text-zinc-200"
                        >
                          <option value="dia">Día</option>
                          <option value="semana">Semana</option>
                          <option value="mes">Mes</option>
                          <option value="anio">Año</option>
                          <option value="all">Todo</option>
                        </select>

                        <button
                          type="button"
                          onClick={() => setShowHistory(!showHistory)}
                          className="text-xs text-zinc-400 hover:text-white underline"
                        >
                          {showHistory ? "Ocultar" : "Mostrar"}
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 bg-zinc-950 border border-zinc-800 rounded-xl p-3 text-xs">
                      <div>
                        <p className="text-[10px] text-zinc-400">Cortes</p>
                        <p className="font-bold text-white">{periodTotals.cortes}</p>
                      </div>
                      <div>
                        <p className="text-[10px] text-zinc-400">Comisiones</p>
                        <p className={`font-bold ${theme.accentText}`}>${periodTotals.comisiones}</p>
                      </div>
                      <div>
                        <p className="text-[10px] text-zinc-400">Barbería</p>
                        <p className="font-bold text-emerald-400">${periodTotals.barberia}</p>
                      </div>
                    </div>

                    <SeasonalCutsChart records={filteredCashHistory} />

                    {showHistory && (
                      filteredCashHistory.length === 0 ? (
                        <p className="text-xs text-zinc-400">
                          No hay cortes de caja en este periodo.
                        </p>
                      ) : (
                        <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                          {filteredCashHistory.map((item) => {
                            const season =
                              item.temporada || (item.fechaIso ? getSeasonFromDate(item.fechaIso) : "Invierno");
                            return (
                              <div
                                key={item.id}
                                className="bg-zinc-950 border border-zinc-800 rounded-xl p-3.5 text-xs space-y-2"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <div className="min-w-0">
                                    <span className="font-bold text-white">
                                      {formatCloseDate(item.fechaIso)}
                                    </span>
                                    <span className="ml-2 text-[10px] px-2 py-0.5 rounded-full bg-zinc-900 border border-zinc-700 text-zinc-300">
                                      {season}
                                    </span>
                                  </div>

                                  <div className="flex items-center gap-2 shrink-0">
                                    <span className="font-extrabold text-emerald-400">
                                      ${item.gananciaBarberiaDia || 0}
                                    </span>
                                    <button
                                      type="button"
                                      disabled={deletingCashId === item.id}
                                      onClick={() => handleDeleteCashRecord(item)}
                                      className="px-2 py-1 rounded-md bg-red-500/15 hover:bg-red-500/25 border border-red-500/40 text-red-300 font-semibold disabled:opacity-50"
                                    >
                                      {deletingCashId === item.id ? "Eliminando..." : "Eliminar"}
                                    </button>
                                  </div>
                                </div>

                                <p className="text-[11px] text-zinc-400">
                                  Cortes: {item.totalCortesHoy || 0} • Caja bruta: ${item.totalGeneralDia || 0} • Comisiones: ${item.totalComisiones || 0}
                                </p>

                                {Array.isArray(item.detalleBarberos) && item.detalleBarberos.length > 0 && (
                                  <div className="pt-1.5 border-t border-zinc-800/80 flex flex-wrap gap-1.5">
                                    {item.detalleBarberos.map((db, idx) => (
                                      <span
                                        key={db.id || idx}
                                        className="px-2 py-0.5 rounded-md bg-zinc-900 border border-zinc-800 text-[10px] text-zinc-300"
                                      >
                                        {db.nombre}: {db.cortesHoy || 0} cortes (${db.comisionBarbero || 0} com.)
                                      </span>
                                    ))}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      )
                    )}
                  </div>
                </div>
              );
            })()}
          </div>
        ) : (
          <div className="bg-zinc-900 border border-red-500/40 text-red-300 text-xs rounded-2xl p-4">
            Rol no autorizado para esta vista. Cierra sesión e ingresa con una cuenta válida.
          </div>
        )}

        {scannerOpen && canAccess(["barbero", "superadmin"]) && (
          <div className="fixed inset-0 z-50 bg-black/85 flex items-center justify-center p-4">
            <div className="bg-zinc-900 border border-zinc-800 rounded-3xl w-full max-w-md p-6 space-y-4">
              <div className="flex justify-between items-center">
                <h3 className="font-bold text-base text-white">Escanear QR del Cliente</h3>
                <button
                  type="button"
                  onClick={() => setScannerOpen(false)}
                  className="text-zinc-400 hover:text-white"
                >
                  <i className="fa-solid fa-xmark text-lg"></i>
                </button>
              </div>

              <div
                id="elite-qr-reader"
                className="w-full rounded-2xl overflow-hidden bg-zinc-950 border border-zinc-800 min-h-[250px]"
              />

              {scannerStatus && (
                <p className="text-xs text-emerald-300 bg-zinc-950 border border-zinc-800 rounded-xl p-3">
                  {scannerStatus}
                </p>
              )}
            </div>
          </div>
        )}

        {bookingOpen && canAccess(["cliente"]) && (
          <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
            <form
              onSubmit={sendWhatsAppBooking}
              className="bg-zinc-900 border border-zinc-800 rounded-3xl w-full max-w-md p-6 space-y-4"
            >
              <div className="flex justify-between items-center">
                <h3 className="font-bold text-base text-white">Agendar Cita</h3>
                <button type="button" onClick={() => setBookingOpen(false)} className="text-zinc-400">
                  <i className="fa-solid fa-xmark"></i>
                </button>
              </div>

              <div>
                <label className="text-xs text-zinc-400 block mb-2">Elige a tu barbero:</label>
                {barbersList.length > 0 ? (
                  <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                    {barbersList.map((b) => {
                      const selected = bookBarber === b.nombre;
                      return (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => setBookBarber(b.nombre)}
                          className={`w-full flex items-center gap-3 p-2.5 rounded-2xl border text-left transition ${
                            selected
                              ? `bg-zinc-800 ${theme.borderCard}`
                              : "bg-zinc-950 border-zinc-800 hover:border-zinc-700"
                          }`}
                        >
                          <BarberAvatar barber={b} sizeClass="w-11 h-11" theme={theme} />
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-bold text-white truncate">{b.nombre}</p>
                            <p className="text-[11px] text-zinc-400">Barbero Studio Élite</p>
                          </div>
                          {selected && (
                            <span className={`text-xs font-extrabold shrink-0 ${theme.accentText}`}>
                              Elegido
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <select
                    value={bookBarber}
                    onChange={(e) => setBookBarber(e.target.value)}
                    className="w-full bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2.5 text-sm text-white"
                  >
                    <option value="Barbero disponible">Barbero disponible</option>
                  </select>
                )}
              </div>

              <div className="grid grid-cols-2 gap-2">
                <input
                  type="date"
                  value={bookDate}
                  onChange={(e) => setBookDate(e.target.value)}
                  required
                  className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                />
                <select
                  value={bookTime}
                  onChange={(e) => setBookTime(e.target.value)}
                  className="bg-zinc-950 border border-zinc-800 rounded-xl px-3 py-2 text-xs text-white"
                >
                  <option>11:00 AM</option>
                  <option>01:00 PM</option>
                  <option>04:00 PM</option>
                  <option>06:30 PM</option>
                </select>
              </div>

              <button
                type="submit"
                className="w-full py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-extrabold text-sm"
              >
                Enviar por WhatsApp
              </button>
            </form>
          </div>
        )}
      </main>
    </div>
  );
}