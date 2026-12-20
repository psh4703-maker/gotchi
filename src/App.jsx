import { useEffect, useRef, useState } from "react";
import HomeSection from "./components/HomeSection";
import PortfolioSection from "./components/PortfolioSection";
import WorkspaceSection from "./components/WorkspaceSection";
import ApplyModal from "./components/ApplyModal";
import DetailModal from "./components/DetailModal";
import WorkspaceModal from "./components/WorkspaceModal";
import ReviewModal from "./components/ReviewModal";
import MultiSelectChips from "./components/MultiSelectChips";
import EditProfileModal from "./components/EditProfileModal";
import Footer from "./components/Footer";
import AdminSection from "./components/AdminSection";
import Avatar from "./components/Avatar";
import NotificationBell from "./components/NotificationBell";
import RehireModal from "./components/RehireModal";
import FreelancerSection from "./components/FreelancerSection";
import FreelancerProfileModal from "./components/FreelancerProfileModal";
import PortfolioUploadModal from "./components/PortfolioUploadModal";
import { isSupabaseConfigured, supabase } from "./lib/supabaseClient";

const tabs = [
  { id: "home", label: "Home" },
  { id: "workspace", label: "Workspace" },
  { id: "freelancer", label: "Freelancer" },
  { id: "portfolio", label: "My Portfolio" },
];

const PRIMARY_TAB_IDS = ["home", "workspace", "freelancer", "portfolio"];

const SKILL_OPTIONS = [
  "기획력",
  "디자인 툴 숙련자",
  "코딩 숙련자",
  "재무 관련 경험자",
  "카피라이팅 경험자",
  "데이터 분석 경험자",
  "SNS/콘텐츠 운영 경험자",
  "영업 경험자",
];
const REWARD_OPTIONS = [
  "현금 보상",
  "인터뷰 우선권",
  "협업 평판 피드백",
  "정규직 전환 기회",
  "활동비 지원",
];
const VALUE_OPTIONS = ["빠른 실험", "고객 집착", "투명한 커뮤니케이션", "데이터 기반 의사결정", "실행력", "수평적 문화"];
const WORK_TYPE_OPTIONS = ["Remote-first", "주 1회 오프라인", "주 2-3회 오프라인", "상근(출근)"];
const JOIN_PROCESS_OPTIONS = ["1개월 협업 후 논의", "3개월 협업 후 논의", "이 미션 완료 후 바로 논의"];
const MEMBER_TYPE_OPTIONS = ["Full-time", "Part-time", "Advisor"];

function friendlyError(message) {
  if (!message) return message;
  return message.replace(/^RATE_LIMIT:\s*/, "");
}

const emptyQuestForm = {
  title: "",
  mission: "",
  period: "7일",
  rewardTags: [],
  rewardDetail: "",
  skills: [],
  offersLongTerm: false,
  teamName: "",
  teamVision: "",
  teamValues: [],
  teamMembers: [],
  joinProcess: JOIN_PROCESS_OPTIONS[0],
  workType: WORK_TYPE_OPTIONS[0],
  longTermReward: "",
};

function App() {
  const [activeTab, setActiveTab] = useState("home");
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [quests, setQuests] = useState([]);
  const [freelancers, setFreelancers] = useState([]);
  const [freelancerTarget, setFreelancerTarget] = useState(null);
  const [viewProfileUserId, setViewProfileUserId] = useState(null);
  const [myPortfolioItems, setMyPortfolioItems] = useState([]);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isMoreMenuOpen, setIsMoreMenuOpen] = useState(false);
  const [isResetPasswordOpen, setIsResetPasswordOpen] = useState(false);
  const [isEditProfileOpen, setIsEditProfileOpen] = useState(false);
  const [isHomePortfolioOpen, setIsHomePortfolioOpen] = useState(false);
  const [isPortfolioUploadOpen, setIsPortfolioUploadOpen] = useState(false);
  const [authMode, setAuthMode] = useState("sign-in");
  const [statusMessage, setStatusMessage] = useState("");
  const [questForm, setQuestForm] = useState(emptyQuestForm);
  const [applications, setApplications] = useState([]);
  const [adminApplications, setAdminApplications] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [detailTarget, setDetailTarget] = useState(null); // { item, type }
  const [applyTarget, setApplyTarget] = useState(null); // { item, type }
  const [workspaceApp, setWorkspaceApp] = useState(null); // application row
  const [messages, setMessages] = useState([]);
  const [reviewApp, setReviewApp] = useState(null); // application row

  const currentUser = session?.user ?? null;

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setStatusMessage(
        "Supabase 환경변수가 아직 없어 실제 로그인과 저장은 비활성화되어 있습니다.",
      );
      return;
    }

    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, nextSession) => {
      setSession(nextSession);
      if (event === "PASSWORD_RECOVERY") {
        setIsResetPasswordOpen(true);
      }
    });

    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      return;
    }

    loadPublicData();
  }, []);

  useEffect(() => {
    if (!currentUser || !isSupabaseConfigured) {
      setProfile(null);
      setApplications([]);
      setReviews([]);
      setNotifications([]);
      setMyPortfolioItems([]);
      return;
    }

    loadProfile(currentUser.id);
    loadApplications(currentUser.id);
    loadReviews(currentUser.id);
    loadNotifications(currentUser.id);
    loadMyPortfolioItems(currentUser.id);
  }, [currentUser]);

  useEffect(() => {
    if (!currentUser || !isSupabaseConfigured) return;

    const channel = supabase
      .channel(`notifications-${currentUser.id}`)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${currentUser.id}` },
        (payload) => {
          setNotifications((prev) => [payload.new, ...prev]);
        },
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [currentUser]);

  const didResolveDeepLink = useRef(false);

  useEffect(() => {
    if (didResolveDeepLink.current) return;
    if (quests.length === 0) return;

    const match = window.location.pathname.match(/^\/quest\/([^/]+)$/);
    if (match) {
      const [, id] = match;
      const item = quests.find((entry) => entry.id === id);
      if (item) {
        setDetailTarget({ item, type: "quest" });
      }
    }
    didResolveDeepLink.current = true;
  }, [quests]);

  useEffect(() => {
    const handlePopState = () => {
      const match = window.location.pathname.match(/^\/quest\/([^/]+)$/);
      if (!match) {
        setDetailTarget(null);
        return;
      }
      const [, id] = match;
      const item = quests.find((entry) => entry.id === id);
      setDetailTarget(item ? { item, type: "quest" } : null);
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [quests]);

  const loadPublicData = async () => {
    const { data: questData, error: questError } = await supabase
      .from("quests")
      .select("*")
      .order("created_at", { ascending: false });

    if (questError) {
      setStatusMessage(
        "데이터를 불러오지 못했습니다. Supabase 테이블과 정책 설정을 확인해주세요.",
      );
      return;
    }

    setQuests(questData ?? []);
    await loadFreelancers();
  };

  const loadFreelancers = async () => {
    const { data: freelancerProfiles, error: profileError } = await supabase
      .from("profiles")
      .select("*")
      .eq("is_freelancer", true)
      .order("created_at", { ascending: false });

    if (profileError || !freelancerProfiles?.length) {
      setFreelancers([]);
      return;
    }

    const { data: portfolioItems } = await supabase
      .from("portfolio_items")
      .select("*")
      .in("owner_id", freelancerProfiles.map((p) => p.id))
      .order("created_at", { ascending: false });

    const withPortfolio = freelancerProfiles.map((profile) => ({
      ...profile,
      portfolio: (portfolioItems ?? []).filter((item) => item.owner_id === profile.id),
    }));

    setFreelancers(withPortfolio);
  };

  const attachProfilesToApplications = async (rows) => {
    const applications = rows ?? [];
    const ids = [...new Set(applications.flatMap((app) => [app.applicant_id, app.owner_id]).filter(Boolean))];

    if (ids.length === 0) return applications;

    const { data: profiles } = await supabase.from("profiles").select("*").in("id", ids);
    const { data: portfolioItems } = await supabase
      .from("portfolio_items")
      .select("*")
      .in("owner_id", ids)
      .order("created_at", { ascending: false });

    const profileMap = new Map(
      (profiles ?? []).map((entry) => [
        entry.id,
        {
          ...entry,
          portfolio: (portfolioItems ?? []).filter((item) => item.owner_id === entry.id),
        },
      ]),
    );

    return applications.map((app) => ({
      ...app,
      applicant_profile: profileMap.get(app.applicant_id) ?? null,
      owner_profile: profileMap.get(app.owner_id) ?? null,
    }));
  };

  const loadProfile = async (userId) => {
    const { data, error } = await supabase
      .from("profiles")
      .select("*")
      .eq("id", userId)
      .single();

    if (!error) {
      setProfile(data);
    }
  };

  const updateProfile = async (fields) => {
    const { error } = await supabase
      .from("profiles")
      .update({
        display_name: fields.displayName,
        role: fields.role,
        avatar_url: fields.avatarUrl || "",
      })
      .eq("id", currentUser.id);

    if (error) {
      setStatusMessage(friendlyError(error.message));
      return;
    }

    setIsEditProfileOpen(false);
    setStatusMessage("프로필이 업데이트됐어요.");
    await loadProfile(currentUser.id);
  };

  const loadMyPortfolioItems = async (userId) => {
    const { data, error } = await supabase
      .from("portfolio_items")
      .select("*")
      .eq("owner_id", userId)
      .order("created_at", { ascending: false });

    if (!error) {
      setMyPortfolioItems(data ?? []);
    }
  };

  const addPortfolioItem = async (item) => {
    const { error } = await supabase.from("portfolio_items").insert({
      owner_id: currentUser.id,
      title: item.title,
      description: item.description,
      link: item.link,
      image_url: item.imageUrl,
    });

    if (error) {
      setStatusMessage(friendlyError(error.message));
      return;
    }

    if (!profile?.is_freelancer) {
      await supabase.from("profiles").update({ is_freelancer: true }).eq("id", currentUser.id);
      await loadProfile(currentUser.id);
    }

    setStatusMessage("포트폴리오가 등록됐어요. Freelancer 메뉴에 공개됩니다.");
    await loadMyPortfolioItems(currentUser.id);
    await loadFreelancers();
  };

  const deletePortfolioItem = async (itemId) => {
    const { error } = await supabase.from("portfolio_items").delete().eq("id", itemId);
    if (error) {
      setStatusMessage(friendlyError(error.message));
      return;
    }
    await loadMyPortfolioItems(currentUser.id);
    await loadFreelancers();
  };

  // 홈 화면 "포트폴리오 올리기" 버튼에서 진입하는 단일 플로우:
  // 소개/역량/희망조건을 저장하면서 동시에 Freelancer 탭 공개를 켜고,
  // 입력된 작업물이 있으면 그것도 같이 등록한다.
  const saveFreelancerProfile = async ({ bio, skills, desiredTerms, item }) => {
    const { error } = await supabase
      .from("profiles")
      .update({
        is_freelancer: true,
        bio: bio || "",
        skills: skills || [],
        desired_terms: desiredTerms || "",
      })
      .eq("id", currentUser.id);

    if (error) {
      setStatusMessage(friendlyError(error.message));
      return;
    }

    if (item && (item.title?.trim() || item.link?.trim() || item.imageUrl)) {
      await addPortfolioItem(item);
    }

    setIsHomePortfolioOpen(false);
    setStatusMessage("포트폴리오가 등록됐어요. Freelancer 탭에서 확인할 수 있어요.");
    await loadProfile(currentUser.id);
    await loadMyPortfolioItems(currentUser.id);
    await loadFreelancers();
  };

  const requireAuth = (nextTab) => {
    if (!currentUser) {
      setAuthMode("sign-in");
      setIsAuthOpen(true);
      return;
    }

    setActiveTab(nextTab);
  };

  const openPortfolioUpload = () => {
    if (!currentUser) {
      setAuthMode("sign-in");
      setIsAuthOpen(true);
      return;
    }

    setIsPortfolioUploadOpen(true);
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    setProfile(null);
    setActiveTab("home");
  };

  const createQuest = async (event) => {
    event.preventDefault();

    if (!currentUser) {
      setIsAuthOpen(true);
      return;
    }

    const reward = [...questForm.rewardTags, questForm.rewardDetail.trim()]
      .filter(Boolean)
      .join(" + ");

    const { error } = await supabase.from("quests").insert({
      owner_id: currentUser.id,
      title: questForm.title,
      mission: questForm.mission,
      period: questForm.period,
      reward,
      skills: questForm.skills,
      offers_long_term: questForm.offersLongTerm,
      team_name: questForm.offersLongTerm ? questForm.teamName : "",
      team_vision: questForm.offersLongTerm ? questForm.teamVision : "",
      team_values: questForm.offersLongTerm ? questForm.teamValues : [],
      team_members: questForm.offersLongTerm ? questForm.teamMembers : [],
      join_process: questForm.offersLongTerm ? questForm.joinProcess : "",
      work_type: questForm.offersLongTerm ? questForm.workType : "",
      long_term_reward: questForm.offersLongTerm ? questForm.longTermReward : "",
    });

    if (error) {
      setStatusMessage(friendlyError(error.message));
      return;
    }

    setQuestForm(emptyQuestForm);
    await loadPublicData();
    setActiveTab("home");
  };

  const createExampleQuests = async () => {
    if (!currentUser) {
      setAuthMode("sign-in");
      setIsAuthOpen(true);
      return;
    }

    const examples = [
      {
        title: "gotchi 온보딩 랜딩페이지 리디자인",
        mission: "첫 방문자가 서비스 구조를 10초 안에 이해하도록 홈 히어로, CTA, 미션 카드 구성을 정리해주세요.",
        period: "7일",
        reward: "300,000원 + 장기 협업 논의",
        skills: ["디자인 툴 숙련자", "브랜딩", "카피라이팅 경험자"],
        offers_long_term: true,
        team_name: "gotchi",
        team_vision: "먼저 일해보고 팀이 되는 창업자 매칭 경험을 만듭니다.",
        team_values: ["빠른 실험", "투명한 커뮤니케이션", "실행력"],
        team_members: [{ name: profile?.display_name || "박승혁", role: "Founder / Product", type: "Full-time" }],
        join_process: "1주 미션 후 정식 합류 논의",
        work_type: "Remote-first",
        long_term_reward: "정식 합류 시 지분/보상 협의",
      },
      {
        title: "프리랜서 갤러리 카드 UX 개선",
        mission: "작업물 이미지 중심으로 사람을 탐색할 수 있게 프리랜서 목록 카드와 hover 인터랙션을 설계해주세요.",
        period: "5일",
        reward: "200,000원",
        skills: ["디자인 툴 숙련자", "UX 설계"],
        offers_long_term: false,
      },
      {
        title: "Supabase 지원서 워크스페이스 QA",
        mission: "지원, 수락, 채팅, 제출, 리뷰까지 핵심 플로우를 직접 테스트하고 깨지는 지점을 정리해주세요.",
        period: "3일",
        reward: "150,000원",
        skills: ["코딩 숙련자", "데이터 분석 경험자"],
        offers_long_term: false,
      },
      {
        title: "초기 유저 인터뷰 질문지 제작",
        mission: "창업 팀 빌딩 경험이 있는 사람을 대상으로 문제 검증 인터뷰 질문지를 만들고 우선순위를 정해주세요.",
        period: "4일",
        reward: "120,000원",
        skills: ["기획", "고객 인터뷰", "데이터 분석 경험자"],
        offers_long_term: true,
        team_name: "gotchi research",
        team_vision: "초기 팀 빌딩의 불확실성을 줄이는 검증 구조를 만듭니다.",
        team_values: ["고객 집착", "데이터 기반 의사결정"],
        team_members: [{ name: profile?.display_name || "박승혁", role: "Founder", type: "Full-time" }],
        join_process: "인터뷰 리서치 후 합류 논의",
        work_type: "Remote-first",
        long_term_reward: "리서치 리드 역할 협의",
      },
      {
        title: "SNS 런칭 콘텐츠 5종 제작",
        mission: "gotchi의 핵심 메시지를 인스타그램/스레드용 콘텐츠로 바꿔 런칭 전 반응을 테스트해주세요.",
        period: "7일",
        reward: "250,000원",
        skills: ["SNS/콘텐츠 운영 경험자", "카피라이팅 경험자", "브랜딩"],
        offers_long_term: false,
      },
      {
        title: "미션 카드 마이크로카피 정리",
        mission: "지원자가 바로 이해하고 지원할 수 있도록 미션 카드의 기간, 보상, 역량 문구 체계를 정리해주세요.",
        period: "2일",
        reward: "80,000원",
        skills: ["카피라이팅 경험자", "기획"],
        offers_long_term: false,
      },
      {
        title: "신뢰 지표 대시보드 시각화",
        mission: "마감 준수, 리뷰 작성률, 재협업 의향 같은 신뢰 지표가 과장되지 않게 보이는 UI를 제안해주세요.",
        period: "6일",
        reward: "220,000원",
        skills: ["디자인 툴 숙련자", "데이터 분석 경험자"],
        offers_long_term: false,
      },
      {
        title: "초기 커뮤니티 운영 플랜 작성",
        mission: "창업자와 프리랜서가 반복적으로 돌아오게 만드는 4주 커뮤니티 운영 플랜을 만들어주세요.",
        period: "1주",
        reward: "180,000원",
        skills: ["SNS/콘텐츠 운영 경험자", "기획", "영업 경험자"],
        offers_long_term: true,
        team_name: "gotchi community",
        team_vision: "검증된 협업 경험이 쌓이는 창업 커뮤니티를 만듭니다.",
        team_values: ["투명한 커뮤니케이션", "빠른 실험"],
        team_members: [{ name: profile?.display_name || "박승혁", role: "Founder", type: "Full-time" }],
        join_process: "4주 운영 플랜 후 정식 합류 논의",
        work_type: "Remote-first",
        long_term_reward: "커뮤니티 파트너 역할 협의",
      },
    ];

    const existingTitles = new Set(quests.filter((quest) => quest.owner_id === currentUser.id).map((quest) => quest.title));
    const newExamples = examples.filter((quest) => !existingTitles.has(quest.title));

    if (newExamples.length === 0) {
      setStatusMessage("이미 예시 미션이 충분히 생성되어 있어요.");
      return;
    }

    const { error } = await supabase.from("quests").insert(
      newExamples.map((quest) => ({
        owner_id: currentUser.id,
        status: "open",
        team_values: [],
        team_members: [],
        join_process: "",
        work_type: "",
        long_term_reward: "",
        ...quest,
      })),
    );

    if (error) {
      setStatusMessage(friendlyError(error.message));
      return;
    }

    setStatusMessage(`예시 미션 ${newExamples.length}개를 네 계정으로 생성했어요.`);
    await loadPublicData();
  };

  const deleteQuest = async (quest) => {
    if (!window.confirm("이 미션을 삭제할까요? 되돌릴 수 없어요.")) return;
    const { error } = await supabase.from("quests").delete().eq("id", quest.id);
    if (error) {
      setStatusMessage(friendlyError(error.message));
      return;
    }
    await loadPublicData();
  };

  // ---- Matching workflow: 지원 -> 수락 -> 워크스페이스 -> 완료 -> 리뷰 ----

  useEffect(() => {
    if (!profile?.is_admin || !isSupabaseConfigured) {
      setAdminApplications([]);
      return;
    }

    supabase
      .from("applications")
      .select("*")
      .order("updated_at", { ascending: false })
      .then(({ data, error }) => {
        if (!error) setAdminApplications(data ?? []);
      });
  }, [profile]);

  const resolveDispute = async (application, status) => {
    const { error } = await supabase
      .from("applications")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", application.id);

    if (error) {
      setStatusMessage(friendlyError(error.message));
      return;
    }

    setStatusMessage("분쟁이 처리됐어요.");
    const { data } = await supabase.from("applications").select("*").order("updated_at", { ascending: false });
    setAdminApplications(data ?? []);
    if (currentUser) await loadApplications(currentUser.id);
  };

  const loadApplications = async (userId) => {
    const { data, error } = await supabase
      .from("applications")
      .select("*")
      .or(`applicant_id.eq.${userId},owner_id.eq.${userId}`)
      .order("updated_at", { ascending: false });

    if (!error) {
      setApplications(await attachProfilesToApplications(data ?? []));
    }
  };

  const loadReviews = async (userId) => {
    const { data, error } = await supabase
      .from("reviews")
      .select("*")
      .eq("reviewee_id", userId);

    if (!error) {
      setReviews(data ?? []);
    }
  };

  const loadNotifications = async (userId) => {
    const { data, error } = await supabase
      .from("notifications")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(30);

    if (!error) {
      setNotifications(data ?? []);
    }
  };

  const openNotification = async (notif) => {
    if (!notif.is_read) {
      await supabase.from("notifications").update({ is_read: true }).eq("id", notif.id);
      setNotifications((prev) => prev.map((n) => (n.id === notif.id ? { ...n, is_read: true } : n)));
    }

    if (notif.application_id) {
      const { data } = await supabase
        .from("applications")
        .select("*")
        .eq("id", notif.application_id)
        .single();
      if (data) {
        const [enriched] = await attachProfilesToApplications([data]);
        setActiveTab("workspace");
        await openWorkspace(enriched ?? data);
      }
    }
  };

  const deleteAccount = async () => {
    const { error } = await supabase.rpc("delete_own_account");
    if (error) {
      setStatusMessage(friendlyError(error.message));
      return;
    }

    setIsEditProfileOpen(false);
    await supabase.auth.signOut();
    setStatusMessage("계정이 삭제됐어요. 그동안 이용해주셔서 감사합니다.");
  };

  const titleForApplication = (app) => {
    if (!app) return "";
    return quests.find((q) => q.id === app.quest_id)?.title ?? "삭제된 미션";
  };

  const findMyApplication = (item) => {
    if (!currentUser) return null;
    return applications.find(
      (app) => app.applicant_id === currentUser.id && app.quest_id === item.id,
    );
  };

  const hasUnreviewedClosedMissions = () => {
    if (!currentUser) return false;
    return applications.some((app) => {
      if (app.status !== "closed") return false;
      if (app.applicant_id === currentUser.id) return !app.applicant_reviewed;
      if (app.owner_id === currentUser.id) return !app.owner_reviewed;
      return false;
    });
  };

  const openDetail = (item) => {
    setDetailTarget({ item, type: "quest" });
    window.history.pushState(null, "", `/quest/${item.id}`);
  };

  const closeDetail = () => {
    setDetailTarget(null);
    if (window.location.pathname !== "/") {
      window.history.pushState(null, "", "/");
    }
  };

  const openApply = (item) => {
    if (!currentUser) {
      setAuthMode("sign-in");
      setIsAuthOpen(true);
      return;
    }
    if (item.owner_id === currentUser.id) {
      setStatusMessage("내가 올린 글에는 지원할 수 없습니다.");
      return;
    }
    if (hasUnreviewedClosedMissions()) {
      setStatusMessage(
        "종료된 미션에 대한 리뷰를 먼저 남겨야 다음 미션에 지원할 수 있어요. Workspace 탭에서 확인해주세요.",
      );
      return;
    }
    setDetailTarget(null);
    setApplyTarget({ item, type: "quest" });
  };

  const [pairHistory, setPairHistory] = useState([]);
  const [counterpartStats, setCounterpartStats] = useState(null);
  const [rehireTarget, setRehireTarget] = useState(null);

  const openWorkspace = async (application) => {
    const [enriched] = application.applicant_profile
      ? [application]
      : await attachProfilesToApplications([application]);
    setDetailTarget(null);
    setApplyTarget(null);
    setWorkspaceApp(enriched ?? application);
    await loadMessages(application.id);
    await loadPairHistory(application);
    await loadCounterpartStats(application);
  };

  const loadCounterpartStats = async (application) => {
    if (!currentUser) return;
    const counterpartId =
      currentUser.id === application.applicant_id ? application.owner_id : application.applicant_id;

    const { data, error } = await supabase
      .rpc("get_user_trust_stats", { target_user_id: counterpartId })
      .single();

    if (!error) {
      setCounterpartStats(data);
    }
  };

  const closeWorkspace = () => {
    setWorkspaceApp(null);
    setMessages([]);
    setAttachmentUrls({});
    setPairHistory([]);
    setCounterpartStats(null);
  };

  const loadPairHistory = async (application) => {
    if (!currentUser) return;
    const counterpartId =
      currentUser.id === application.applicant_id ? application.owner_id : application.applicant_id;

    const { data, error } = await supabase
      .from("applications")
      .select("*")
      .eq("status", "closed")
      .or(
        `and(applicant_id.eq.${currentUser.id},owner_id.eq.${counterpartId}),and(applicant_id.eq.${counterpartId},owner_id.eq.${currentUser.id})`,
      )
      .order("updated_at", { ascending: false });

    if (!error) {
      setPairHistory(data ?? []);
    }
  };

  const rehireCollaborator = async (fields) => {
    if (!rehireTarget || !currentUser) return;

    const collaboratorId =
      currentUser.id === rehireTarget.applicant_id ? rehireTarget.owner_id : rehireTarget.applicant_id;

    const { data: newQuest, error: questError } = await supabase
      .from("quests")
      .insert({
        owner_id: currentUser.id,
        title: fields.title,
        mission: fields.mission,
        period: fields.period,
        reward: fields.reward,
        skills: [],
      })
      .select()
      .single();

    if (questError) {
      setStatusMessage(friendlyError(questError.message));
      return;
    }

    const { data: newApplication, error: appError } = await supabase
      .from("applications")
      .insert({
        quest_id: newQuest.id,
        applicant_id: collaboratorId,
        owner_id: currentUser.id,
        note: "이전에 함께 일했던 사이라 재계약으로 바로 시작돼요.",
        status: "accepted",
      })
      .select()
      .single();

    if (appError) {
      setStatusMessage(friendlyError(appError.message));
      return;
    }

    setRehireTarget(null);
    setStatusMessage("새 미션이 시작됐어요. 워크스페이스에서 바로 진행하세요.");
    await loadPublicData();
    await loadApplications(currentUser.id);
    setActiveTab("workspace");
    await openWorkspace(newApplication);
  };

  const proposeToFreelancer = async (fields) => {
    if (!freelancerTarget || !currentUser) return;

    const { data: newQuest, error: questError } = await supabase
      .from("quests")
      .insert({
        owner_id: currentUser.id,
        title: fields.title,
        mission: fields.mission,
        period: fields.period,
        reward: fields.reward,
        skills: [],
      })
      .select()
      .single();

    if (questError) {
      setStatusMessage(friendlyError(questError.message));
      return;
    }

    const { error: appError } = await supabase.from("applications").insert({
      quest_id: newQuest.id,
      applicant_id: freelancerTarget.id,
      owner_id: currentUser.id,
      note: "포트폴리오를 보고 먼저 미션을 제안했어요.",
      status: "pending",
    });

    if (appError) {
      setStatusMessage(friendlyError(appError.message));
      return;
    }

    setFreelancerTarget(null);
    setStatusMessage("미션을 제안했어요. 상대방이 수락하면 워크스페이스에서 진행할 수 있어요.");
    await loadPublicData();
    if (currentUser) await loadApplications(currentUser.id);
  };

  const [attachmentUrls, setAttachmentUrls] = useState({});

  const loadMessages = async (applicationId) => {
    const { data, error } = await supabase
      .from("application_messages")
      .select("*")
      .eq("application_id", applicationId)
      .order("created_at", { ascending: true });

    if (!error) {
      setMessages(data ?? []);
      await loadAttachmentUrls(data ?? []);
    }
  };

  const loadAttachmentUrls = async (messageRows) => {
    const paths = messageRows.filter((m) => m.attachment_path).map((m) => m.attachment_path);
    if (paths.length === 0) return;

    const entries = await Promise.all(
      paths.map(async (path) => {
        const { data } = await supabase.storage.from("attachments").createSignedUrl(path, 60 * 60);
        return [path, data?.signedUrl];
      }),
    );

    setAttachmentUrls((prev) => ({ ...prev, ...Object.fromEntries(entries) }));
  };

  const sendMessage = async (body) => {
    if (!workspaceApp || !currentUser) return;
    const { error } = await supabase.from("application_messages").insert({
      application_id: workspaceApp.id,
      sender_id: currentUser.id,
      body,
    });

    if (error) {
      setStatusMessage(friendlyError(error.message));
      return;
    }
    await loadMessages(workspaceApp.id);
  };

  const sendAttachment = async (file) => {
    if (!workspaceApp || !currentUser) return;

    const path = `${workspaceApp.id}/${Date.now()}-${file.name}`;
    const { error: uploadError } = await supabase.storage.from("attachments").upload(path, file);

    if (uploadError) {
      setStatusMessage(friendlyError(uploadError.message));
      return;
    }

    const { error } = await supabase.from("application_messages").insert({
      application_id: workspaceApp.id,
      sender_id: currentUser.id,
      body: "",
      attachment_path: path,
      attachment_name: file.name,
      attachment_type: file.type,
    });

    if (error) {
      setStatusMessage(friendlyError(error.message));
      return;
    }
    await loadMessages(workspaceApp.id);
  };

  const submitApplication = async (note) => {
    if (!applyTarget || !currentUser) return;
    const { item } = applyTarget;

    const { error } = await supabase.from("applications").insert({
      quest_id: item.id,
      applicant_id: currentUser.id,
      owner_id: item.owner_id,
      note,
    });

    if (error) {
      setStatusMessage(friendlyError(error.message));
      return;
    }

    setApplyTarget(null);
    setStatusMessage("지원이 접수됐습니다. Workspace 탭에서 진행 상황을 확인하세요.");
    await loadApplications(currentUser.id);
    setActiveTab("workspace");
  };

  const refreshWorkspaceApp = async (applicationId, userId) => {
    const { data, error } = await supabase
      .from("applications")
      .select("*")
      .eq("id", applicationId)
      .single();

    if (!error && data) {
      const [enriched] = await attachProfilesToApplications([data]);
      setWorkspaceApp(enriched ?? data);
    }
    await loadApplications(userId);
  };

  const respondApplication = async (application, status) => {
    const { error } = await supabase
      .from("applications")
      .update({ status, updated_at: new Date().toISOString() })
      .eq("id", application.id);

    if (error) {
      setStatusMessage(friendlyError(error.message));
      return;
    }
    await refreshWorkspaceApp(application.id, currentUser.id);
  };

  const submitWork = async (application, submissionNote, submissionLink) => {
    const { error } = await supabase
      .from("applications")
      .update({
        status: "submitted",
        submission_note: submissionNote,
        submission_link: submissionLink,
        updated_at: new Date().toISOString(),
      })
      .eq("id", application.id);

    if (error) {
      setStatusMessage(friendlyError(error.message));
      return;
    }
    await refreshWorkspaceApp(application.id, currentUser.id);
  };

  const closeApplication = async (application) => {
    const { error } = await supabase
      .from("applications")
      .update({ status: "closed", updated_at: new Date().toISOString() })
      .eq("id", application.id);

    if (error) {
      setStatusMessage(friendlyError(error.message));
      return;
    }
    await refreshWorkspaceApp(application.id, currentUser.id);
  };

  const raiseDispute = async (application) => {
    const { error } = await supabase
      .from("applications")
      .update({ status: "disputed", updated_at: new Date().toISOString() })
      .eq("id", application.id);

    if (error) {
      setStatusMessage(friendlyError(error.message));
      return;
    }
    setStatusMessage(
      "분쟁으로 표시됐어요. gotchi 운영진이 확인 후 다시 진행 상태로 돌려드릴게요.",
    );
    await refreshWorkspaceApp(application.id, currentUser.id);
  };

  const updatePaymentNote = async (application, paymentNote) => {
    const { error } = await supabase
      .from("applications")
      .update({ payment_note: paymentNote, updated_at: new Date().toISOString() })
      .eq("id", application.id);

    if (error) {
      setStatusMessage(friendlyError(error.message));
      return;
    }
    await refreshWorkspaceApp(application.id, currentUser.id);
  };

  const confirmPayment = async (application, confirmed) => {
    const { error } = await supabase
      .from("applications")
      .update({ payment_confirmed: confirmed, updated_at: new Date().toISOString() })
      .eq("id", application.id);

    if (error) {
      setStatusMessage(friendlyError(error.message));
      return;
    }
    await refreshWorkspaceApp(application.id, currentUser.id);
  };

  const submitReview = async (application, revieweeId, { tags, comment, isPublic }) => {
    const { error } = await supabase.from("reviews").insert({
      application_id: application.id,
      reviewer_id: currentUser.id,
      reviewee_id: revieweeId,
      tags,
      comment,
      is_public: isPublic,
    });

    if (error) {
      setStatusMessage(friendlyError(error.message));
      return;
    }

    const field = currentUser.id === application.applicant_id ? "applicant_reviewed" : "owner_reviewed";
    await supabase.from("applications").update({ [field]: true }).eq("id", application.id);
  };

  const submitReviewForApp = async (application, { tags, comment, privateNote }) => {
    const revieweeId =
      currentUser.id === application.applicant_id ? application.owner_id : application.applicant_id;

    await submitReview(application, revieweeId, { tags, comment, isPublic: true });
    if (privateNote.trim()) {
      await submitReview(application, revieweeId, { tags: [], comment: privateNote, isPublic: false });
    }

    setStatusMessage("리뷰가 등록됐습니다. 다음 미션에도 지원할 수 있어요.");
    setReviewApp(null);
    await refreshWorkspaceApp(application.id, currentUser.id);
    await loadReviews(currentUser.id);
  };

  const allTabs = profile?.is_admin ? [...tabs, { id: "admin", label: "Admin" }] : tabs;
  const primaryTabs = allTabs.filter((tab) => PRIMARY_TAB_IDS.includes(tab.id));
  const moreTabs = allTabs.filter((tab) => !PRIMARY_TAB_IDS.includes(tab.id));

  const renderSection = () => {
    switch (activeTab) {
      case "home":
        return (
          <HomeSection
            quests={quests}
            freelancers={freelancers}
            applications={applications}
            onCreateQuest={() => requireAuth("create-quest")}
            onUploadPortfolio={openPortfolioUpload}
            onCreateExamples={createExampleQuests}
            canCreateExamples={Boolean(currentUser)}
            onSelectQuest={openDetail}
            onSelectFreelancer={(freelancer) => setFreelancerTarget(freelancer)}
            onOpenPortfolioUpload={() => {
              if (!currentUser) {
                setAuthMode("sign-in");
                setIsAuthOpen(true);
                return;
              }
              setIsHomePortfolioOpen(true);
            }}
          />
        );
      case "freelancer":
        return (
          <FreelancerSection
            freelancers={freelancers}
            currentUser={currentUser}
            onSelectFreelancer={(freelancer) => setFreelancerTarget(freelancer)}
          />
        );
      case "workspace":
        return (
          <WorkspaceSection
            applications={applications}
            quests={quests}
            currentUser={currentUser}
            onOpenApplication={openWorkspace}
            onLogin={() => setIsAuthOpen(true)}
          />
        );
      case "portfolio":
        return (
          <PortfolioSection
            user={currentUser}
            profile={profile}
            quests={quests.filter((quest) => quest.owner_id === currentUser?.id)}
            applications={applications.map((app) => ({
              ...app,
              title: quests.find((q) => q.id === app.quest_id)?.title ?? "삭제된 미션",
            }))}
            reviews={reviews}
            onLogin={() => setIsAuthOpen(true)}
            onOpenApplication={openWorkspace}
            onDeleteQuest={deleteQuest}
            onEditProfile={() => setIsEditProfileOpen(true)}
          />
        );
      case "admin":
        return profile?.is_admin ? (
          <AdminSection
            applications={adminApplications}
            quests={quests}
            onResolve={resolveDispute}
          />
        ) : null;
      case "create-quest":
        return (
          <CreateQuestSection
            form={questForm}
            setForm={setQuestForm}
            onSubmit={createQuest}
            onCancel={() => setActiveTab("home")}
          />
        );
      default:
        return null;
    }
  };

  return (
    <div className="min-h-screen pb-20 text-slate-950 lg:pb-0">
      <header className="sticky top-0 z-40 border-b border-slate-100 bg-white/95 backdrop-blur-xl">
        <nav className="mx-auto flex min-h-16 max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:min-h-24 sm:gap-10 sm:px-8 sm:py-4 lg:px-10">
          <button
            type="button"
            onClick={() => setActiveTab("home")}
            className="group flex shrink-0 items-center gap-4 text-left"
          >
            <div className="text-[2.65rem] font-black leading-none tracking-[-0.08em] text-black transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.035] sm:text-[3.35rem]">
              g
            </div>
            <div className="text-left">
              <p className="text-base font-black tracking-tight text-black">
                gotchi
              </p>
              <p className="hidden text-[13px] font-normal leading-5 text-slate-600 sm:block">
                먼저 일해보고, 팀이 되는 곳
              </p>
            </div>
          </button>

          <div className="hidden flex-1 items-center justify-center gap-8 lg:flex">
            {primaryTabs.map((tab, index) => {
              const isActive = activeTab === tab.id;

              return (
                <span key={tab.id} className="flex shrink-0 items-center">
                  {index > 0 && <span className="mr-8 h-4 w-px bg-slate-300/80" aria-hidden="true" />}
                  <button
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`group relative shrink-0 whitespace-nowrap px-1 py-3 text-[15px] font-normal uppercase leading-none tracking-normal transition duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 ${
                      isActive ? "text-black" : "text-slate-600 hover:text-black"
                    }`}
                  >
                    {tab.label}
                    <span
                      className={`absolute inset-x-0 -bottom-0.5 mx-auto h-px rounded-full bg-black transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                        isActive ? "w-full opacity-100" : "w-0 opacity-0 group-hover:w-full group-hover:opacity-100"
                      }`}
                    />
                  </button>
                </span>
              );
            })}

            {moreTabs.length > 0 && (
              <>
                <span className="h-4 w-px bg-slate-300/80" aria-hidden="true" />
                <div className="relative shrink-0">
                  <button
                    type="button"
                    onClick={() => setIsMoreMenuOpen((prev) => !prev)}
                    className={`flex shrink-0 items-center gap-1 whitespace-nowrap px-1 py-3 text-[15px] font-normal leading-none tracking-normal transition duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 ${
                      moreTabs.some((tab) => tab.id === activeTab) ? "text-black" : "text-slate-600 hover:text-black"
                    }`}
                  >
                    더보기
                    <span className={`text-xs transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${isMoreMenuOpen ? "rotate-180" : ""}`}>▼</span>
                  </button>

                  {isMoreMenuOpen && (
                    <>
                      <div className="fixed inset-0 z-30" onClick={() => setIsMoreMenuOpen(false)} />
                      <div className="absolute left-1/2 z-40 mt-2 w-52 -translate-x-1/2 animate-[menuFloat_260ms_cubic-bezier(0.22,1,0.36,1)] overflow-hidden rounded-2xl border border-slate-100 bg-white p-2 shadow-xl shadow-slate-200/60">
                        {moreTabs.map((tab) => (
                          <button
                            key={tab.id}
                            type="button"
                            onClick={() => {
                              setActiveTab(tab.id);
                              setIsMoreMenuOpen(false);
                            }}
                            className={`block w-full rounded-xl px-4 py-3 text-left text-sm font-bold transition-colors ${
                              activeTab === tab.id ? "bg-black text-white" : "text-slate-600 hover:bg-slate-50 hover:text-black"
                            }`}
                          >
                            {tab.label}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-4 sm:gap-5">
            {currentUser ? (
              <>
                <NotificationBell notifications={notifications} onOpenNotification={openNotification} />
                <div className="flex items-center gap-3">
                  <Avatar
                    avatarUrl={profile?.avatar_url}
                    name={profile?.display_name || currentUser.email}
                    size={40}
                  />
                  <span className="hidden max-w-32 truncate text-[15px] font-semibold text-black sm:inline">
                    {profile?.display_name || currentUser.email?.split("@")[0]}
                  </span>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="hidden text-[13px] font-normal text-slate-500 transition-colors hover:text-black sm:inline"
                  >
                    로그아웃
                  </button>
                </div>
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setAuthMode("sign-in");
                  setIsAuthOpen(true);
                }}
                className="whitespace-nowrap rounded-full bg-black px-5 py-2.5 text-sm font-black text-white transition-transform hover:scale-105"
              >
                로그인
              </button>
            )}
          </div>
        </nav>
      </header>

      {statusMessage && (
        <div className="mx-auto mt-4 max-w-3xl px-4">
          <div className="glass rounded-2xl border-amber-200/70 px-4 py-3 text-center text-sm font-bold text-amber-800">
            {statusMessage}
          </div>
        </div>
      )}

      <main>{renderSection()}</main>

      <Footer />

      <nav
        aria-label="모바일 메뉴"
        className="fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-1/2 z-40 grid w-[min(26rem,calc(100vw-1.5rem))] -translate-x-1/2 grid-cols-4 gap-1 rounded-full border border-slate-200/80 bg-white/90 p-1.5 shadow-[0_14px_40px_-16px_rgba(15,23,42,0.28)] backdrop-blur-2xl lg:hidden"
      >
        {primaryTabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={`mobile-${tab.id}`}
              type="button"
              aria-current={isActive ? "page" : undefined}
              onClick={() => setActiveTab(tab.id)}
              className={`flex min-h-11 min-w-0 items-center justify-center rounded-full px-1 text-[10px] font-bold transition-all duration-300 sm:text-xs ${
                isActive ? "bg-slate-950 text-white shadow-sm" : "text-slate-500 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <span className="max-w-full truncate">{tab.id === "portfolio" ? "Portfolio" : tab.label}</span>
            </button>
          );
        })}
      </nav>

      {detailTarget && (
        <DetailModal
          item={detailTarget.item}
          currentUser={currentUser}
          myApplication={findMyApplication(detailTarget.item)}
          onApply={openApply}
          onOpenWorkspace={openWorkspace}
          onClose={closeDetail}
        />
      )}

      {applyTarget && (
        <ApplyModal
          item={applyTarget.item}
          onSubmit={submitApplication}
          onClose={() => setApplyTarget(null)}
        />
      )}

      {workspaceApp && currentUser && (
        <WorkspaceModal
          application={{ ...workspaceApp, title: titleForApplication(workspaceApp) }}
          currentUser={currentUser}
          messages={messages}
          attachmentUrls={attachmentUrls}
          onSendAttachment={sendAttachment}
          myReview={
            currentUser.id === workspaceApp.applicant_id
              ? workspaceApp.applicant_reviewed
              : workspaceApp.owner_reviewed
          }
          onSendMessage={sendMessage}
          onAccept={() => respondApplication(workspaceApp, "accepted")}
          onReject={() => respondApplication(workspaceApp, "rejected")}
          onSubmitWork={(text) => submitWork(workspaceApp, text, "")}
          onConfirmClose={() => closeApplication(workspaceApp)}
          onRaiseDispute={() => raiseDispute(workspaceApp)}
          onUpdatePaymentNote={(note) => updatePaymentNote(workspaceApp, note)}
          onConfirmPayment={(confirmed) => confirmPayment(workspaceApp, confirmed)}
          onClose={closeWorkspace}
          onOpenReview={() => setReviewApp(workspaceApp)}
          pairHistory={pairHistory
            .filter((app) => app.id !== workspaceApp.id)
            .map((app) => ({ ...app, title: titleForApplication(app) }))}
          counterpartStats={counterpartStats}
          onRehire={() => setRehireTarget(workspaceApp)}
          onViewProfile={() => setViewProfileUserId(workspaceApp.applicant_id)}
        />
      )}

      {rehireTarget && (
        <RehireModal onSubmit={rehireCollaborator} onClose={() => setRehireTarget(null)} />
      )}

      {freelancerTarget && !freelancerTarget.showProposeForm && (
        <FreelancerProfileModal
          freelancer={freelancerTarget}
          onClose={() => setFreelancerTarget(null)}
          onPropose={() => setFreelancerTarget({ ...freelancerTarget, showProposeForm: true })}
        />
      )}

      {freelancerTarget?.showProposeForm && (
        <RehireModal
          eyebrow="Propose"
          heading={`${freelancerTarget.display_name}님에게 미션 제안하기`}
          description="포트폴리오를 보고 먼저 제안하는 미션이에요. 상대방이 수락하면 워크스페이스가 열려요."
          submitLabel="제안 보내기"
          onSubmit={proposeToFreelancer}
          onClose={() => setFreelancerTarget(null)}
        />
      )}

      {viewProfileUserId && (
        <ApplicantProfileModal userId={viewProfileUserId} onClose={() => setViewProfileUserId(null)} />
      )}

      {isHomePortfolioOpen && currentUser && (
        <PortfolioUploadModal
          userId={currentUser.id}
          profile={profile}
          portfolioItems={myPortfolioItems}
          onSave={saveFreelancerProfile}
          onDeleteItem={deletePortfolioItem}
          onClose={() => setIsHomePortfolioOpen(false)}
        />
      )}

      {reviewApp && (
        <ReviewModal
          onSubmit={(payload) => submitReviewForApp(reviewApp, payload)}
          onClose={() => setReviewApp(null)}
        />
      )}

      {isEditProfileOpen && (
        <EditProfileModal
          user={currentUser}
          profile={profile}
          onSubmit={updateProfile}
          onClose={() => setIsEditProfileOpen(false)}
          onDeleteAccount={deleteAccount}
        />
      )}

      {isPortfolioUploadOpen && currentUser && (
        <PortfolioUploadModal
          userId={currentUser.id}
          onAdd={addPortfolioItem}
          onClose={() => setIsPortfolioUploadOpen(false)}
        />
      )}

      {isAuthOpen && (
        <AuthModal
          mode={authMode}
          setMode={setAuthMode}
          onClose={() => setIsAuthOpen(false)}
          onAuthed={() => setIsAuthOpen(false)}
          onError={setStatusMessage}
        />
      )}

      {isResetPasswordOpen && (
        <ResetPasswordModal
          onClose={() => setIsResetPasswordOpen(false)}
          onDone={(message) => {
            setIsResetPasswordOpen(false);
            setStatusMessage(message);
          }}
        />
      )}
    </div>
  );
}

function translateAuthError(message) {
  const map = {
    "User already registered": "이미 가입된 이메일이에요. 로그인하거나 비밀번호를 찾아주세요.",
    "Invalid login credentials": "이메일 또는 비밀번호가 올바르지 않아요.",
    "Email not confirmed": "이메일 인증이 아직 안 됐어요. 받은 메일함을 확인해주세요.",
    "Password should be at least 6 characters": "비밀번호는 최소 6자 이상이어야 해요.",
    "For security purposes, you can only request this after 60 seconds.":
      "보안을 위해 재전송은 60초 뒤에 다시 시도할 수 있어요.",
  };
  return map[message] ?? message;
}

function AuthModal({ mode, setMode, onClose, onAuthed, onError }) {
  const [form, setForm] = useState({
    email: "",
    password: "",
    displayName: "",
    role: "",
  });
  const [isLoading, setIsLoading] = useState(false);
  const [resetSent, setResetSent] = useState(false);

  const isSignUp = mode === "sign-up";
  const isForgot = mode === "forgot";

  const submit = async (event) => {
    event.preventDefault();

    if (!isSupabaseConfigured) {
      onError("Supabase 환경변수를 먼저 설정해야 실제 로그인이 가능합니다.");
      return;
    }

    setIsLoading(true);

    if (isForgot) {
      const { error } = await supabase.auth.resetPasswordForEmail(form.email, {
        redirectTo: window.location.origin,
      });

      setIsLoading(false);

      if (error) {
        onError(translateAuthError(error.message));
        return;
      }

      setResetSent(true);
      return;
    }

    if (isSignUp) {
      const { data, error } = await supabase.auth.signUp({
        email: form.email,
        password: form.password,
        options: {
          data: {
            display_name: form.displayName,
            role: form.role || "Founder",
          },
        },
      });

      if (error) {
        onError(translateAuthError(error.message));
        setIsLoading(false);
        return;
      }

      if (data.user?.identities?.length === 0) {
        onError("이미 가입된 이메일이에요. 로그인하거나 비밀번호를 찾아주세요.");
        setIsLoading(false);
        return;
      }

      if (data.user && !data.session) {
        onError("가입 확인 메일을 보냈습니다. 메일 인증 후 로그인해주세요.");
      }
    } else {
      const { error } = await supabase.auth.signInWithPassword({
        email: form.email,
        password: form.password,
      });

      if (error) {
        onError(translateAuthError(error.message));
        setIsLoading(false);
        return;
      }
    }

    setIsLoading(false);
    onAuthed();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-slate-950/40 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-4 backdrop-blur-md sm:items-center sm:py-8">
      <form onSubmit={submit} className="glass-strong max-h-[calc(100dvh-2rem)] w-full max-w-md overflow-y-auto rounded-[28px] p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-black text-[#1B1F4D]">gotchi account</p>
            <h2 className="mt-2 text-2xl font-black text-slate-950">
              {isForgot ? "비밀번호 찾기" : isSignUp ? "회원가입" : "로그인"}
            </h2>
            {isForgot && (
              <p className="mt-2 text-sm leading-6 text-slate-500">
                가입할 때 쓴 이메일로 재설정 링크를 보내드려요.
              </p>
            )}
          </div>
          <button type="button" onClick={onClose} className="glass-pill rounded-full px-3 py-1 text-sm font-black text-slate-500 hover:text-slate-900">
            x
          </button>
        </div>

        {isForgot ? (
          resetSent ? (
            <p className="mt-6 rounded-2xl bg-emerald-50 p-4 text-sm font-bold text-emerald-700">
              {form.email}(으)로 재설정 링크를 보냈어요. 메일함(스팸함도)을 확인해주세요.
            </p>
          ) : (
            <TextInput
              label="이메일"
              type="email"
              value={form.email}
              onChange={(value) => setForm((prev) => ({ ...prev, email: value }))}
              placeholder="you@example.com"
            />
          )
        ) : (
          <>
            {isSignUp && (
              <>
                <TextInput
                  label="이름"
                  value={form.displayName}
                  onChange={(value) => setForm((prev) => ({ ...prev, displayName: value }))}
                  placeholder="예: 박승혁"
                />
                <TextInput
                  label="주요 역할"
                  value={form.role}
                  onChange={(value) => setForm((prev) => ({ ...prev, role: value }))}
                  placeholder="예: Founder, Designer, Developer"
                />
              </>
            )}

            <TextInput
              label="이메일"
              type="email"
              value={form.email}
              onChange={(value) => setForm((prev) => ({ ...prev, email: value }))}
              placeholder="you@example.com"
            />
            <TextInput
              label="비밀번호"
              type="password"
              value={form.password}
              onChange={(value) => setForm((prev) => ({ ...prev, password: value }))}
              placeholder="8자 이상"
            />
          </>
        )}

        {!resetSent && (
          <button
            disabled={isLoading}
            className="mt-6 w-full rounded-2xl bg-[#1B1F4D] px-5 py-4 text-sm font-black text-white shadow-[0_14px_24px_-10px_rgba(27,31,77,0.45)] transition hover:bg-[#262B63] disabled:opacity-50"
          >
            {isLoading
              ? "처리 중..."
              : isForgot
                ? "재설정 링크 보내기"
                : isSignUp
                  ? "회원가입하기"
                  : "로그인하기"}
          </button>
        )}

        {!isForgot && !isSignUp && (
          <button
            type="button"
            onClick={() => setMode("forgot")}
            className="mt-3 w-full text-xs font-bold text-slate-400 hover:text-slate-700"
          >
            비밀번호를 잊으셨나요?
          </button>
        )}

        <button
          type="button"
          onClick={() => setMode(isForgot ? "sign-in" : isSignUp ? "sign-in" : "sign-up")}
          className="mt-4 w-full text-sm font-bold text-slate-500 hover:text-slate-950"
        >
          {isForgot ? "로그인으로 돌아가기" : isSignUp ? "이미 계정이 있어요" : "처음이라면 회원가입하기"}
        </button>
      </form>
    </div>
  );
}

function ResetPasswordModal({ onClose, onDone }) {
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setError("");

    if (password.length < 6) {
      setError("비밀번호는 최소 6자 이상이어야 해요.");
      return;
    }
    if (password !== confirm) {
      setError("두 비밀번호가 서로 달라요.");
      return;
    }

    setIsLoading(true);
    const { error: updateError } = await supabase.auth.updateUser({ password });
    setIsLoading(false);

    if (updateError) {
      setError(translateAuthError(updateError.message));
      return;
    }

    onDone("비밀번호가 변경됐어요. 새 비밀번호로 로그인해주세요.");
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/50 px-4 backdrop-blur-md">
      <form onSubmit={submit} className="glass-strong w-full max-w-md rounded-[28px] p-6">
        <p className="text-sm font-black text-[#1B1F4D]">gotchi account</p>
        <h2 className="mt-2 text-2xl font-black text-slate-950">새 비밀번호 설정</h2>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          새로 사용할 비밀번호를 입력해주세요.
        </p>

        <TextInput label="새 비밀번호" type="password" value={password} onChange={setPassword} placeholder="6자 이상" />
        <TextInput label="새 비밀번호 확인" type="password" value={confirm} onChange={setConfirm} placeholder="다시 한 번 입력" />

        {error && <p className="mt-3 text-sm font-bold text-[#ff3b30]">{error}</p>}

        <button
          disabled={isLoading}
          className="mt-6 w-full rounded-2xl bg-[#1B1F4D] px-5 py-4 text-sm font-black text-white shadow-[0_14px_24px_-10px_rgba(27,31,77,0.45)] transition hover:bg-[#262B63] disabled:opacity-50"
        >
          {isLoading ? "변경 중..." : "비밀번호 변경하기"}
        </button>

        <button
          type="button"
          onClick={onClose}
          className="mt-4 w-full text-sm font-bold text-slate-500 hover:text-slate-950"
        >
          취소
        </button>
      </form>
    </div>
  );
}

function CreateQuestSection({ form, setForm, onSubmit, onCancel }) {
  const [memberDraft, setMemberDraft] = useState({ name: "", role: "", type: MEMBER_TYPE_OPTIONS[0] });

  const addMember = () => {
    if (!memberDraft.name.trim() || !memberDraft.role.trim()) return;
    setForm((prev) => ({ ...prev, teamMembers: [...prev.teamMembers, memberDraft] }));
    setMemberDraft({ name: "", role: "", type: MEMBER_TYPE_OPTIONS[0] });
  };

  const removeMember = (index) => {
    setForm((prev) => ({ ...prev, teamMembers: prev.teamMembers.filter((_, i) => i !== index) }));
  };

  return (
    <EditorShell title="새 미션 올리기" eyebrow="Create Mission">
      <form onSubmit={onSubmit} className="space-y-5">
        <TextInput label="미션 제목" value={form.title} onChange={(value) => setForm((prev) => ({ ...prev, title: value }))} />
        <TextareaInput label="해결이 필요한 구체적 미션" value={form.mission} onChange={(value) => setForm((prev) => ({ ...prev, mission: value }))} />
        <TextInput label="기간" value={form.period} onChange={(value) => setForm((prev) => ({ ...prev, period: value }))} />

        <MultiSelectChips
          label="필요 역량"
          options={SKILL_OPTIONS}
          selected={form.skills}
          onChange={(skills) => setForm((prev) => ({ ...prev, skills }))}
        />

        <MultiSelectChips
          label="보상 유형"
          options={REWARD_OPTIONS}
          selected={form.rewardTags}
          onChange={(rewardTags) => setForm((prev) => ({ ...prev, rewardTags }))}
          allowCustom={false}
        />
        <TextInput
          label="보상 상세 (선택)"
          value={form.rewardDetail}
          onChange={(value) => setForm((prev) => ({ ...prev, rewardDetail: value }))}
          placeholder="예: 800,000원"
        />

        <div className="rounded-2xl border border-dashed border-slate-300 p-4">
          <label className="flex items-center gap-3">
            <input
              type="checkbox"
              checked={form.offersLongTerm}
              onChange={(event) => setForm((prev) => ({ ...prev, offersLongTerm: event.target.checked }))}
              className="h-4 w-4"
            />
            <span className="text-sm font-black text-slate-800">
              이 미션은 장기 합류로 이어질 수 있어요
            </span>
          </label>
          <p className="mt-1 pl-7 text-xs text-slate-500">
            체크하면 지원자가 미션 지원 전에 팀 정보를 미리 볼 수 있어요.
          </p>

          {form.offersLongTerm && (
            <div className="mt-5 space-y-5 border-t border-slate-200 pt-5">
              <TextInput label="팀 이름" value={form.teamName} onChange={(value) => setForm((prev) => ({ ...prev, teamName: value }))} />
              <TextareaInput label="팀 비전" value={form.teamVision} onChange={(value) => setForm((prev) => ({ ...prev, teamVision: value }))} />

              <MultiSelectChips
                label="팀 가치관"
                options={VALUE_OPTIONS}
                selected={form.teamValues}
                onChange={(teamValues) => setForm((prev) => ({ ...prev, teamValues }))}
              />

              <TextInput
                label="장기 합류시 조건 (현금 우선, 지분은 추후 별도 협의)"
                value={form.longTermReward}
                onChange={(value) => setForm((prev) => ({ ...prev, longTermReward: value }))}
                placeholder="예: 활동비 지급, 세부 조건은 협의 후 결정"
              />

              <div>
                <p className="text-sm font-black text-slate-800">근무 형태</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {WORK_TYPE_OPTIONS.map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setForm((prev) => ({ ...prev, workType: option }))}
                      className={`rounded-full px-3 py-2 text-xs font-bold transition ${
                        form.workType === option ? "bg-slate-950 text-white" : "glass-pill text-slate-600 hover:bg-white/70"
                      }`}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-sm font-black text-slate-800">합류 방식</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {JOIN_PROCESS_OPTIONS.map((option) => (
                    <button
                      key={option}
                      type="button"
                      onClick={() => setForm((prev) => ({ ...prev, joinProcess: option }))}
                      className={`rounded-full px-3 py-2 text-xs font-bold transition ${
                        form.joinProcess === option ? "bg-slate-950 text-white" : "glass-pill text-slate-600 hover:bg-white/70"
                      }`}
                    >
                      {option}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <p className="text-sm font-black text-slate-800">현재 팀원 (선택)</p>
                {form.teamMembers.length > 0 && (
                  <div className="mt-2 space-y-2">
                    {form.teamMembers.map((member, index) => (
                      <div key={`${member.name}-${index}`} className="glass-pill flex items-center justify-between rounded-2xl px-4 py-2">
                        <span className="text-sm font-bold text-slate-700">
                          {member.name} · {member.role}
                        </span>
                        <div className="flex items-center gap-2">
                          <span className="rounded-full bg-slate-950 px-2 py-1 text-xs font-black text-white">{member.type}</span>
                          <button type="button" onClick={() => removeMember(index)} className="text-xs font-black text-slate-400 hover:text-slate-900">
                            x
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
                <div className="mt-2 flex flex-wrap gap-2">
                  <input
                    value={memberDraft.name}
                    onChange={(event) => setMemberDraft((prev) => ({ ...prev, name: event.target.value }))}
                    placeholder="이름"
                    className="glass-pill w-28 rounded-2xl px-3 py-2 text-sm outline-none focus:ring-4 focus:ring-[#1B1F4D]/15"
                  />
                  <input
                    value={memberDraft.role}
                    onChange={(event) => setMemberDraft((prev) => ({ ...prev, role: event.target.value }))}
                    placeholder="역할 (예: Founder / Product)"
                    className="glass-pill flex-1 rounded-2xl px-3 py-2 text-sm outline-none focus:ring-4 focus:ring-[#1B1F4D]/15"
                  />
                  <select
                    value={memberDraft.type}
                    onChange={(event) => setMemberDraft((prev) => ({ ...prev, type: event.target.value }))}
                    className="glass-pill rounded-2xl px-3 py-2 text-sm outline-none"
                  >
                    {MEMBER_TYPE_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                  <button type="button" onClick={addMember} className="glass-pill rounded-2xl px-4 py-2 text-sm font-black text-slate-600 hover:bg-white/70">
                    팀원 추가
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        <EditorActions submitLabel="미션 등록하기" onCancel={onCancel} />
      </form>
    </EditorShell>
  );
}

function EditorShell({ eyebrow, title, children }) {
  return (
    <section className="min-h-screen px-5 py-10 sm:px-6 lg:px-8">
      <div className="glass-strong mx-auto max-w-3xl rounded-[32px] p-6 sm:p-8">
        <p className="text-sm font-black text-[#1B1F4D]">{eyebrow}</p>
        <h1 className="mt-3 text-3xl font-black tracking-tight text-slate-950">
          {title}
        </h1>
        <p className="mt-3 text-sm leading-6 text-slate-500">
          등록한 글은 Supabase 데이터베이스에 저장되고 모든 방문자에게 노출됩니다.
        </p>
        <div className="mt-7">{children}</div>
      </div>
    </section>
  );
}

function TextInput({ label, value, onChange, placeholder, type = "text" }) {
  return (
    <label className="mt-4 block text-sm font-black text-slate-800">
      {label}
      <input
        required
        type={type}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className="glass-pill mt-2 w-full rounded-2xl px-4 py-3 text-sm outline-none transition focus:border-[#1B1F4D]/40 focus:ring-4 focus:ring-[#1B1F4D]/15"
      />
    </label>
  );
}

function TextareaInput({ label, value, onChange }) {
  return (
    <label className="block text-sm font-black text-slate-800">
      {label}
      <textarea
        required
        rows={5}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="glass-pill mt-2 w-full resize-none rounded-2xl px-4 py-3 text-sm outline-none transition focus:border-[#1B1F4D]/40 focus:ring-4 focus:ring-[#1B1F4D]/15"
      />
    </label>
  );
}

function EditorActions({ submitLabel, onCancel }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row">
      <button className="flex-1 rounded-2xl bg-gradient-to-b from-slate-800 to-slate-950 px-5 py-4 text-sm font-black text-white shadow-[0_1px_0_rgba(255,255,255,0.15)_inset,0_14px_24px_-10px_rgba(15,23,42,0.5)] transition hover:brightness-110">
        {submitLabel}
      </button>
      <button
        type="button"
        onClick={onCancel}
        className="glass-pill flex-1 rounded-2xl px-5 py-4 text-sm font-black text-slate-600 transition hover:bg-white/70"
      >
        취소
      </button>
    </div>
  );
}

export default App;
