import { useMemo, useState } from "react";
import Avatar from "./Avatar";

function FreelancerSection({ freelancers, currentUser, onSelectFreelancer }) {
  const [query, setQuery] = useState("");
  const normalizedQuery = query.trim().toLowerCase();

  const filtered = useMemo(() => {
    return (freelancers ?? [])
      .filter((freelancer) => freelancer.id !== currentUser?.id)
      .filter((freelancer) => {
        if (!normalizedQuery) return true;
        const portfolioText = (freelancer.portfolio ?? [])
          .flatMap((item) => [item.title, item.description, item.link])
          .join(" ");
        const haystack = [
          freelancer.display_name,
          freelancer.role,
          freelancer.bio,
          portfolioText,
          ...(freelancer.skills ?? []),
        ]
          .join(" ")
          .toLowerCase();
        return haystack.includes(normalizedQuery);
      });
  }, [currentUser?.id, freelancers, normalizedQuery]);

  return (
    <section className="min-h-screen px-5 py-10 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8 text-center">
          <p className="mb-3 text-sm font-bold text-[#1B1F4D]">Find talent</p>
          <h1 className="text-4xl font-black tracking-tight text-slate-950 md:text-5xl">
            작업물을 보고 사람을 찾으세요
          </h1>
          <p className="mt-4 text-base leading-7 text-slate-600">
            한 사람의 작업물을 한 줄로 훑어보고, 마음에 들면 바로 미션을 제안할 수 있어요.
          </p>
        </div>

        <div className="relative mb-8">
          <svg
            className="pointer-events-none absolute left-5 top-1/2 -translate-y-1/2 text-slate-400"
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <circle cx="11" cy="11" r="8" />
            <path d="m21 21-4.35-4.35" />
          </svg>
          <input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="작업물, 이름, 분야, 역량으로 검색"
            className="w-full rounded-full border border-slate-200/80 bg-white py-3.5 pl-12 pr-5 text-sm text-slate-800 shadow-[0_12px_28px_-14px_rgba(27,31,77,0.25)] outline-none transition focus:border-[#1B1F4D]/30 focus:shadow-[0_16px_32px_-14px_rgba(27,31,77,0.35)] focus:ring-4 focus:ring-[#1B1F4D]/10"
          />
        </div>

        {filtered.length === 0 ? (
          <div className="glass empty-breathe rounded-3xl border-dashed p-10 text-center">
            <h2 className="text-2xl font-black text-slate-950">아직 공개된 프리랜서가 없습니다</h2>
            <p className="mt-3 text-sm leading-6 text-slate-500">
              홈에서 포트폴리오를 올린 프리랜서의 작업물이 여기에 표시됩니다.
            </p>
          </div>
        ) : (
          <div className="space-y-8">
            {filtered.map((freelancer) => (
              <FreelancerWorkRow
                key={freelancer.id}
                freelancer={freelancer}
                onClick={() => onSelectFreelancer(freelancer)}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

function FreelancerWorkRow({ freelancer, onClick }) {
  const works = freelancer.portfolio ?? [];
  const field = freelancer.role || freelancer.skills?.[0] || "Freelancer";
  const visibleWorks = works.slice(0, 4);

  return (
    <article className="freelancer-work-row overflow-hidden rounded-[28px] border border-slate-100 bg-white shadow-[0_18px_50px_-42px_rgba(15,23,42,0.45)]">
      <div className="flex flex-col gap-5 p-5 lg:flex-row lg:items-center lg:justify-between">
        <button type="button" onClick={onClick} className="flex min-w-0 items-center gap-4 text-left">
          <Avatar avatarUrl={freelancer.avatar_url} name={freelancer.display_name} size={58} />
          <div className="min-w-0">
            <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
              <h2 className="truncate text-2xl font-black tracking-tight text-slate-950">{freelancer.display_name}</h2>
              <span className="text-sm font-semibold text-slate-400">{field}</span>
            </div>
            <p className="mt-1 line-clamp-1 text-sm leading-6 text-slate-500">
              {freelancer.bio || (freelancer.skills ?? []).slice(0, 3).join(" · ") || "작업물을 공개한 프리랜서"}
            </p>
          </div>
        </button>

        <div className="flex flex-wrap gap-2">
          {(freelancer.skills ?? []).slice(0, 2).map((skill) => (
            <span key={skill} className="rounded-xl bg-slate-50 px-3 py-2 text-xs font-black text-slate-500">
              {skill}
            </span>
          ))}
          {freelancer.skills?.length > 2 && (
            <span className="rounded-xl bg-slate-50 px-3 py-2 text-xs font-black text-slate-400">
              +{freelancer.skills.length - 2}
            </span>
          )}
        </div>
      </div>

      {visibleWorks.length > 0 ? (
        <div className="grid gap-px bg-slate-100 md:grid-cols-2 xl:grid-cols-4">
          {visibleWorks.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={onClick}
              className="group image-shine relative aspect-[1.55/1] overflow-hidden bg-slate-100 text-left"
            >
              {item.image_url ? (
                <img
                  src={item.image_url}
                  alt={item.title}
                  className="h-full w-full object-cover transition duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]"
                />
              ) : (
                <div className="flex h-full items-center justify-center bg-slate-50 px-6 text-center">
                  <p className="text-sm font-black text-slate-500">{item.title}</p>
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/45 to-transparent p-4 opacity-0 transition group-hover:opacity-100">
                <p className="line-clamp-1 text-sm font-black text-white">{item.title}</p>
              </div>
            </button>
          ))}
        </div>
      ) : (
        <button
          type="button"
          onClick={onClick}
          className="flex min-h-44 w-full items-center justify-center border-t border-slate-100 bg-slate-50 text-sm font-bold text-slate-400 transition hover:bg-white hover:text-[#1B1F4D]"
        >
          아직 공개된 작업물은 없지만 프로필을 볼 수 있어요
        </button>
      )}
    </article>
  );
}

export default FreelancerSection;
