import React, { useMemo, useState } from 'react';
import {
  BookOpen,
  Database,
  ExternalLink,
  Film,
  GraduationCap,
  Link2,
  Play,
  Plus,
  Search,
  Sparkles,
  Video,
  X,
} from 'lucide-react';
import {
  CURATED_BRANCH_COURSES,
  CURATED_REAL_LECTURES,
  curatedToLectureVideo,
  DEGREE_BRANCHES,
  DEGREE_CATEGORIES,
} from '../lib/degreeCatalog';
import { importDegreeCatalogToFirestore, submitLectureVideo } from '../lib/studyService';
import { formatFileSize, uploadVideoFile } from '../lib/uploadService';
import {
  fetchVideoMetadata,
  getEmbedUrl,
  getVideoThumbnailUrl,
  isDirectVideoFile,
} from '../lib/videoUtils';
import {
  ASSETS,
  formatTimestamp,
  SCHEMA_LIMITS,
  type Course,
  type LectureVideo,
  type PublicProfile,
} from '../types/studysnap';
import { SafeImage } from './SafeImage';

interface VideosViewProps {
  profile: PublicProfile;
  videos: LectureVideo[];
  courses: Course[];
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}

export function VideosView({ profile, videos, courses, onToast }: VideosViewProps) {
  const [selectedDegree, setSelectedDegree] = useState<string>('all');
  const [selectedBranch, setSelectedBranch] = useState<string>('all');
  const [courseFilter, setCourseFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [activeVideo, setActiveVideo] = useState<LectureVideo | null>(null);

  // Admin / Faculty catalog import & real-time Add Video modal state
  const [syncingCatalog, setSyncingCatalog] = useState(false);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [sourceMode, setSourceMode] = useState<'url' | 'file'>('url');
  const [vidTitle, setVidTitle] = useState('');
  const [vidInstructor, setVidInstructor] = useState('');
  const [vidDesc, setVidDesc] = useState('');
  const [vidUrl, setVidUrl] = useState('');
  const [vidThumb, setVidThumb] = useState<string>(ASSETS.lectureAlgorithms);
  const [vidDuration, setVidDuration] = useState('25 min');
  const [vidCourseId, setVidCourseId] = useState('');
  const [uploadedVidName, setUploadedVidName] = useState('');
  const [uploadedVidSize, setUploadedVidSize] = useState(0);
  const [uploadingVideoFile, setUploadingVideoFile] = useState(false);
  const [fetchingMeta, setFetchingMeta] = useState(false);
  const [submittingVideo, setSubmittingVideo] = useState(false);

  const isAdmin = profile.role === 'admin';
  const canAddVideo =
    isAdmin || (profile.role === 'professor' && profile.professorStatus === 'approved');

  // Map courses by ID so Firestore lectures without explicit branch inherit from their course
  const courseMap = useMemo(() => {
    const map = new Map<string, Course>();
    for (const c of courses) {
      map.set(c.id, c);
    }
    return map;
  }, [courses]);

  // Merge live Firestore courses with curated branch courses for seamless browsing
  const browseCourses = useMemo(() => {
    const merged: Array<{
      id: string;
      code: string;
      name: string;
      degreeCategory: string;
      branch: string;
      description?: string;
    }> = [];
    const seenIds = new Set<string>();
    for (const c of courses) {
      seenIds.add(c.id);
      merged.push({
        id: c.id,
        code: c.code,
        name: c.name,
        degreeCategory: c.degreeCategory || 'B.Tech / B.E',
        branch: c.branch || 'CSE',
        description: c.description,
      });
    }
    for (const cur of CURATED_BRANCH_COURSES) {
      if (!seenIds.has(cur.id)) {
        merged.push(cur);
      }
    }
    return merged;
  }, [courses]);

  // Merge real-time Firestore videos (first, live via onSnapshot) + curated real university videos
  const mergedVideos = useMemo(() => {
    const result: LectureVideo[] = [];
    const seenIds = new Set<string>();
    const seenBranchUrl = new Set<string>();

    for (const v of videos) {
      const course = courseMap.get(v.courseId);
      const degreeCategory = v.degreeCategory || course?.degreeCategory || 'B.Tech / B.E';
      const branch = v.branch || course?.branch || 'CSE';
      const normalized: LectureVideo = { ...v, degreeCategory, branch };
      seenIds.add(normalized.id);
      seenBranchUrl.add(`${branch}::${normalized.videoUrl.trim()}`);
      result.push(normalized);
    }

    for (const cur of CURATED_REAL_LECTURES) {
      const key = `${cur.branch}::${cur.videoUrl.trim()}`;
      if (seenIds.has(cur.id) || seenBranchUrl.has(key)) continue;
      result.push(curatedToLectureVideo(cur));
    }

    return result;
  }, [videos, courseMap]);

  // Check if there are curated items not yet persisted to Firestore (for Admin sync button)
  const hasUnsyncedCatalog = useMemo(() => {
    const existingCourseIds = new Set(courses.map((c) => c.id));
    const existingVideoIds = new Set(videos.map((v) => v.id));
    return (
      CURATED_BRANCH_COURSES.some((c) => !existingCourseIds.has(c.id)) ||
      CURATED_REAL_LECTURES.some((v) => !existingVideoIds.has(v.id))
    );
  }, [courses, videos]);

  // Branches visible for the active degree category (plus any custom branch from Firestore)
  const visibleBranches = useMemo(() => {
    const base =
      selectedDegree === 'all'
        ? DEGREE_BRANCHES
        : DEGREE_BRANCHES.filter((b) => b.degreeCategory === selectedDegree);

    const knownCodes = new Set(base.map((b) => b.code));
    const extras: typeof DEGREE_BRANCHES = [];

    for (const v of mergedVideos) {
      const bCode = v.branch || 'CSE';
      const dCat = v.degreeCategory || 'B.Tech / B.E';
      if (selectedDegree !== 'all' && dCat !== selectedDegree) continue;
      if (!knownCodes.has(bCode)) {
        knownCodes.add(bCode);
        extras.push({
          id: bCode.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
          code: bCode,
          name: bCode,
          degreeCategory: dCat,
          description: `Campus lectures for ${bCode} (${dCat}).`,
        });
      }
    }

    return [...base, ...extras];
  }, [selectedDegree, mergedVideos]);

  // Video counts per branch for the filter tabs
  const branchVideoCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const v of mergedVideos) {
      const dCat = v.degreeCategory || 'B.Tech / B.E';
      if (selectedDegree !== 'all' && dCat !== selectedDegree) continue;
      const bCode = v.branch || 'CSE';
      counts[bCode] = (counts[bCode] || 0) + 1;
    }
    return counts;
  }, [mergedVideos, selectedDegree]);

  // Courses available in the filter dropdown for active degree & branch
  const filteredDropdownCourses = useMemo(() => {
    return browseCourses.filter((c) => {
      if (selectedDegree !== 'all' && c.degreeCategory !== selectedDegree) return false;
      if (selectedBranch !== 'all' && c.branch !== selectedBranch) return false;
      return true;
    });
  }, [browseCourses, selectedDegree, selectedBranch]);

  // Filtered lectures
  const filteredVideos = useMemo(() => {
    const q = search.trim().toLowerCase();
    return mergedVideos.filter((v) => {
      if (selectedDegree !== 'all' && v.degreeCategory !== selectedDegree) return false;
      if (selectedBranch !== 'all' && v.branch !== selectedBranch) return false;
      if (courseFilter !== 'all' && v.courseId !== courseFilter) return false;
      if (
        q &&
        !v.title.toLowerCase().includes(q) &&
        !v.description.toLowerCase().includes(q) &&
        !v.professorName.toLowerCase().includes(q) &&
        !v.courseName.toLowerCase().includes(q) &&
        !(v.branch || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [mergedVideos, selectedDegree, selectedBranch, courseFilter, search]);

  // Branch-wise grouped sections when viewing all branches without narrow search
  const groupedByBranch = useMemo(() => {
    const groups: Array<{
      branchCode: string;
      branchName: string;
      degreeCategory: string;
      description: string;
      coursesInBranch: typeof browseCourses;
      items: LectureVideo[];
    }> = [];

    for (const b of visibleBranches) {
      const items = filteredVideos.filter((v) => (v.branch || 'CSE') === b.code);
      if (items.length === 0) continue;
      const coursesInBranch = browseCourses.filter((c) => c.branch === b.code);
      groups.push({
        branchCode: b.code,
        branchName: b.name,
        degreeCategory: b.degreeCategory,
        description: b.description,
        coursesInBranch,
        items,
      });
    }
    return groups;
  }, [visibleBranches, filteredVideos, browseCourses]);

  // Up Next playlist for active lecture player (same branch)
  const upNextVideos = useMemo(() => {
    if (!activeVideo) return [];
    return mergedVideos.filter(
      (v) => v.branch === activeVideo.branch && v.id !== activeVideo.id,
    );
  }, [mergedVideos, activeVideo]);

  const handleSyncCatalog = async (branchOnly?: string) => {
    if (!isAdmin) return;
    setSyncingCatalog(true);
    try {
      const res = await importDegreeCatalogToFirestore(profile, branchOnly);
      if (res.coursesAdded === 0 && res.videosAdded === 0) {
        onToast('All degree branches, courses, and lectures are already synced in Firestore.');
      } else {
        onToast(
          `Imported ${res.coursesAdded} branch courses and ${res.videosAdded} real lecture videos live to Firestore.`,
        );
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Catalog sync failed', 'error');
    } finally {
      setSyncingCatalog(false);
    }
  };

  const openAddModal = (preselectBranch?: string) => {
    let defaultCourseId = courses[0]?.id || '';
    if (preselectBranch) {
      const match = courses.find((c) => c.branch === preselectBranch);
      if (match) defaultCourseId = match.id;
    } else if (selectedBranch !== 'all') {
      const match = courses.find((c) => c.branch === selectedBranch);
      if (match) defaultCourseId = match.id;
    }
    setVidCourseId(defaultCourseId);
    setSourceMode('url');
    setVidTitle('');
    setVidInstructor('');
    setVidDesc('');
    setVidUrl('');
    setVidThumb(ASSETS.lectureAlgorithms);
    setVidDuration('25 min');
    setUploadedVidName('');
    setUploadedVidSize(0);
    setAddModalOpen(true);
  };

  const handleFetchMeta = async () => {
    if (!vidUrl.trim()) {
      onToast('Paste a YouTube or Vimeo lecture URL first.', 'error');
      return;
    }
    setFetchingMeta(true);
    try {
      const meta = await fetchVideoMetadata(vidUrl);
      if (meta.title) setVidTitle(meta.title);
      if (meta.authorName) setVidInstructor(meta.authorName);
      if (meta.thumbnailUrl) setVidThumb(meta.thumbnailUrl);
      if (!vidDesc.trim() && meta.title) {
        setVidDesc(`Real ${meta.provider} lecture by ${meta.authorName}: ${meta.title}.`);
      }
      onToast(`Loaded video details from ${meta.provider}.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not fetch video info', 'error');
    } finally {
      setFetchingMeta(false);
    }
  };

  const handleVideoFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingVideoFile(true);
    try {
      const uploaded = await uploadVideoFile(file);
      setVidUrl(uploaded.url);
      setUploadedVidName(uploaded.fileName);
      setUploadedVidSize(uploaded.fileSize);
      if (!vidTitle.trim()) {
        setVidTitle(uploaded.fileName.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' '));
      }
      onToast(`Uploaded ${uploaded.fileName} (${formatFileSize(uploaded.fileSize)}).`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Video file upload failed', 'error');
    } finally {
      setUploadingVideoFile(false);
      e.target.value = '';
    }
  };

  const handleAddVideoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const course = courses.find((c) => c.id === (vidCourseId || courses[0]?.id));
    if (!course) {
      onToast(
        isAdmin
          ? 'Click "Sync All Branches to Database" first so branch courses exist in Firestore.'
          : 'No courses available yet. Ask an Admin to import or add courses.',
        'error',
      );
      return;
    }
    if (!vidUrl.trim()) {
      onToast('Paste a YouTube/Vimeo URL or upload a video file.', 'error');
      return;
    }

    setSubmittingVideo(true);
    try {
      const resolvedThumb =
        vidThumb && vidThumb !== ASSETS.lectureAlgorithms
          ? vidThumb
          : getVideoThumbnailUrl(vidUrl, ASSETS.lectureAlgorithms);

      await submitLectureVideo(profile, {
        title: vidTitle,
        description: vidDesc,
        courseId: course.id,
        courseName: course.name,
        collegeId: course.collegeId,
        degreeCategory: course.degreeCategory || 'B.Tech / B.E',
        branch: course.branch || 'CSE',
        videoUrl: vidUrl,
        durationLabel: vidDuration,
        thumbnailUrl: resolvedThumb,
        instructorOverride: vidInstructor.trim() || undefined,
      });

      onToast(
        isAdmin
          ? 'Lecture video added and live immediately in real time!'
          : 'Lecture video submitted for Admin review (real-time status in Professor Portal).',
      );
      setAddModalOpen(false);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to publish lecture video', 'error');
    } finally {
      setSubmittingVideo(false);
    }
  };

  const activeEmbedUrl = activeVideo ? getEmbedUrl(activeVideo.videoUrl) : null;
  const previewEmbedUrl = vidUrl ? getEmbedUrl(vidUrl) : null;

  const renderVideoCard = (vid: LectureVideo) => {
    const thumb = vid.thumbnailUrl || getVideoThumbnailUrl(vid.videoUrl, ASSETS.lectureAlgorithms);
    return (
      <article
        key={vid.id}
        className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden flex flex-col justify-between hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
      >
        <div>
          <button
            type="button"
            onClick={() => setActiveVideo(vid)}
            className="relative block w-full aspect-video bg-slate-900 overflow-hidden group cursor-pointer"
          >
            <SafeImage
              src={thumb}
              alt={vid.title}
              fallbackTitle={vid.courseName}
              className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-200"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent flex items-end justify-between p-4">
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-white">
                <Play className="w-3.5 h-3.5 fill-current" />
                Play Lecture
              </span>
              {vid.durationLabel && (
                <span className="font-mono tabular-nums text-xs text-white/95">
                  {vid.durationLabel}
                </span>
              )}
            </div>
          </button>

          <div className="p-5">
            <div className="text-xs text-slate-500 dark:text-slate-400 mb-1.5 truncate">
              <span className="font-medium text-teal-700 dark:text-teal-400">{vid.branch || 'CSE'}</span>
              <span aria-hidden="true"> · </span>
              <span>{vid.courseName}</span>
            </div>
            <h4 className="font-display text-base font-semibold text-[#0B192C] dark:text-white leading-snug mb-2 line-clamp-2">
              {vid.title}
            </h4>
            <p className="text-sm text-slate-600 dark:text-slate-300 line-clamp-2 leading-relaxed">
              {vid.description}
            </p>
          </div>
        </div>

        <div className="px-5 py-3.5 border-t border-slate-100 dark:border-slate-800/80 flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
          <span className="truncate">
            {vid.professorName}
            {vid.createdAt ? ` · ${formatTimestamp(vid.createdAt)}` : ''}
          </span>
          <button
            type="button"
            onClick={() => setActiveVideo(vid)}
            className="font-medium text-teal-700 dark:text-teal-400 hover:text-teal-800 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Watch Now
          </button>
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-6">
      {/* Page Header & Real-Time Actions */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#0B192C] dark:text-white">
            Degree Branch Lecture Videos
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Real playable university lectures organized by degree category and engineering/academic
            branch. New uploads and imports appear in real time.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {isAdmin && hasUnsyncedCatalog && (
            <button
              type="button"
              disabled={syncingCatalog}
              onClick={() => handleSyncCatalog()}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-800 dark:text-slate-100 bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Database className="w-4 h-4 text-teal-700 dark:text-teal-400" />
              {syncingCatalog ? 'Syncing Catalog...' : 'Sync All Branches to Database'}
            </button>
          )}

          {canAddVideo && (
            <button
              type="button"
              onClick={() => openAddModal()}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add / Import Video
            </button>
          )}
        </div>
      </div>

      {/* Degree Category & Branch Filter Workspace */}
      <div className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl p-4 space-y-4">
        {/* Degree Category Switcher */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-800/80">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400 shrink-0">
            <GraduationCap className="w-4 h-4 text-teal-700 dark:text-teal-400" />
            <span>Degree Category</span>
          </div>
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/90 rounded-lg overflow-x-auto">
            <button
              type="button"
              onClick={() => {
                setSelectedDegree('all');
                setSelectedBranch('all');
                setCourseFilter('all');
              }}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                selectedDegree === 'all'
                  ? 'bg-white dark:bg-[#0F1B2D] text-[#0B192C] dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-[#0B192C] dark:hover:text-white'
              }`}
            >
              All Degrees
            </button>
            {DEGREE_CATEGORIES.map((deg) => (
              <button
                key={deg}
                type="button"
                onClick={() => {
                  setSelectedDegree(deg);
                  setSelectedBranch('all');
                  setCourseFilter('all');
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  selectedDegree === deg
                    ? 'bg-white dark:bg-[#0F1B2D] text-[#0B192C] dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-[#0B192C] dark:hover:text-white'
                }`}
              >
                {deg}
              </button>
            ))}
          </div>
        </div>

        {/* Branch Selector Tabs */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setSelectedBranch('all');
              setCourseFilter('all');
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
              selectedBranch === 'all'
                ? 'bg-teal-700 text-white border-teal-700'
                : 'bg-slate-50 dark:bg-slate-900/60 text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:bg-slate-100 dark:hover:bg-slate-800'
            }`}
          >
            All Branches ({Object.values(branchVideoCounts).reduce((a, b) => a + b, 0)})
          </button>
          {visibleBranches.map((b) => {
            const count = branchVideoCounts[b.code] || 0;
            const active = selectedBranch === b.code;
            return (
              <button
                key={b.id}
                type="button"
                onClick={() => {
                  setSelectedBranch(b.code);
                  setCourseFilter('all');
                }}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-teal-700 text-white border-teal-700'
                    : 'bg-white dark:bg-[#0F1B2D] text-slate-700 dark:text-slate-200 border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                }`}
              >
                {b.code}{' '}
                <span
                  className={`font-mono tabular-nums ${active ? 'text-teal-100' : 'text-slate-400'}`}
                >
                  ({count})
                </span>
              </button>
            );
          })}
        </div>

        {/* Search & Course Filter */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search lectures, branches, courses, or faculty..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:bg-white dark:focus:bg-[#0F1B2D] focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <select
            value={courseFilter}
            onChange={(e) => setCourseFilter(e.target.value)}
            aria-label="Filter lectures by course"
            className="px-3 py-2 text-xs font-medium bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
          >
            <option value="all">
              All Courses ({filteredDropdownCourses.length})
            </option>
            {filteredDropdownCourses.map((c) => (
              <option key={c.id} value={c.id}>
                {c.branch} · {c.code} · {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Lecture Video Catalog — Branch-Wise Sections or Filtered Grid */}
      {filteredVideos.length === 0 ? (
        <div className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center">
          <Video className="w-8 h-8 text-slate-400 mx-auto mb-3" />
          <h3 className="font-display text-base font-semibold text-[#0B192C] dark:text-white mb-1">
            No matching lecture videos
          </h3>
          <p className="text-sm text-slate-600 dark:text-slate-300 max-w-md mx-auto">
            Try switching the degree category, selecting another branch, or clearing your search
            filter.
          </p>
        </div>
      ) : selectedBranch === 'all' && !search.trim() && courseFilter === 'all' ? (
        <div className="space-y-10">
          {groupedByBranch.map((group) => (
            <section key={group.branchCode} className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
                <div>
                  <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
                    {group.degreeCategory} · {group.branchCode}
                  </p>
                  <h3 className="font-display text-lg font-bold text-[#0B192C] dark:text-white mt-0.5">
                    {group.branchName}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">{group.description}</p>
                  {group.coursesInBranch.length > 0 && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1">
                      <BookOpen className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      {group.coursesInBranch.map((c, idx) => (
                        <span key={c.id}>
                          <span className="font-mono text-slate-700 dark:text-slate-200">{c.code}</span> {c.name}
                          {idx < group.coursesInBranch.length - 1 ? ' · ' : ''}
                        </span>
                      ))}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
                    {group.items.length} {group.items.length === 1 ? 'lecture' : 'lectures'}
                  </span>
                  {canAddVideo && (
                    <button
                      type="button"
                      onClick={() => openAddModal(group.branchCode)}
                      className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap cursor-pointer"
                    >
                      + Add to {group.branchCode}
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {group.items.map(renderVideoCard)}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="space-y-4">
          {selectedBranch !== 'all' && (
            <div className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-teal-700 dark:text-teal-400">
                  {visibleBranches.find((b) => b.code === selectedBranch)?.degreeCategory ||
                    selectedDegree}{' '}
                  · {selectedBranch}
                </p>
                <h3 className="font-display text-lg font-bold text-[#0B192C] dark:text-white mt-0.5">
                  {visibleBranches.find((b) => b.code === selectedBranch)?.name || selectedBranch}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                  {visibleBranches.find((b) => b.code === selectedBranch)?.description}
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <span className="font-mono tabular-nums text-xs text-slate-500 dark:text-slate-400">
                  {filteredVideos.length} playable{' '}
                  {filteredVideos.length === 1 ? 'lecture' : 'lectures'}
                </span>
                {canAddVideo && (
                  <button
                    type="button"
                    onClick={() => openAddModal(selectedBranch)}
                    className="px-3 py-1.5 text-xs font-medium text-teal-700 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/50 hover:bg-teal-100 dark:hover:bg-teal-900/60 rounded-lg whitespace-nowrap cursor-pointer"
                  >
                    + Add {selectedBranch} Video
                  </button>
                )}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredVideos.map(renderVideoCard)}
          </div>
        </div>
      )}

      {/* Two-Zone Lecture Player Modal */}
      {activeVideo && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl max-w-6xl w-full max-h-[92vh] overflow-hidden flex flex-col">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4 shrink-0">
              <div className="min-w-0">
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  <span className="font-medium text-teal-700 dark:text-teal-400">
                    {activeVideo.degreeCategory || 'B.Tech / B.E'} · {activeVideo.branch || 'CSE'}
                  </span>
                  <span aria-hidden="true"> · </span>
                  <span>{activeVideo.courseName}</span>
                  <span aria-hidden="true"> · </span>
                  <span>{activeVideo.professorName}</span>
                  {activeVideo.durationLabel ? ` · ${activeVideo.durationLabel}` : ''}
                </p>
                <h3 className="font-display text-lg font-semibold text-[#0B192C] dark:text-white mt-0.5 truncate">
                  {activeVideo.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveVideo(null)}
                aria-label="Close lecture player"
                className="p-1.5 text-slate-400 hover:text-slate-800 dark:hover:text-white rounded-lg cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 overflow-y-auto">
              {/* Primary Video Stage */}
              <div className="lg:col-span-8 flex flex-col border-b lg:border-b-0 lg:border-r border-slate-200 dark:border-slate-800">
                <div className="bg-slate-950 aspect-video w-full">
                  {activeEmbedUrl ? (
                    <iframe
                      key={activeVideo.id}
                      src={activeEmbedUrl}
                      title={activeVideo.title}
                      className="w-full h-full"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  ) : isDirectVideoFile(activeVideo.videoUrl) ? (
                    <video
                      key={activeVideo.id}
                      src={activeVideo.videoUrl}
                      controls
                      autoPlay
                      className="w-full h-full"
                    />
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-white">
                      <Video className="w-10 h-10 text-slate-400 mb-3" />
                      <p className="text-sm text-slate-300 mb-4 max-w-md">
                        This lecture is hosted on an external academic video platform.
                      </p>
                      <a
                        href={activeVideo.videoUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium bg-teal-700 hover:bg-teal-600 rounded-lg text-white"
                      >
                        Open Lecture Stream
                        <ExternalLink className="w-4 h-4" />
                      </a>
                    </div>
                  )}
                </div>

                <div className="p-6 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                      Syllabus Overview · Faculty / Source: {activeVideo.professorName}
                    </p>
                    <a
                      href={activeVideo.videoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline whitespace-nowrap"
                    >
                      Open Original Stream
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                  <p className="text-sm text-slate-700 dark:text-slate-200 leading-relaxed">
                    {activeVideo.description}
                  </p>
                </div>
              </div>

              {/* Branch Playlist Queue */}
              <aside className="lg:col-span-4 bg-slate-50/70 dark:bg-slate-900/50 p-5 flex flex-col">
                <div className="mb-3">
                  <h4 className="font-display text-sm font-semibold text-[#0B192C] dark:text-white">
                    More in {activeVideo.branch || 'this Branch'}
                  </h4>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Click any lecture to switch instantaneously.
                  </p>
                </div>

                {upNextVideos.length === 0 ? (
                  <p className="text-xs text-slate-500 dark:text-slate-400 py-6">
                    No other lectures in this branch yet.
                  </p>
                ) : (
                  <div className="space-y-2.5 overflow-y-auto max-h-[420px] pr-1">
                    {upNextVideos.map((nextVid) => (
                      <button
                        key={nextVid.id}
                        type="button"
                        onClick={() => setActiveVideo(nextVid)}
                        className="w-full text-left bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 hover:border-teal-400 rounded-lg p-2.5 flex items-start gap-3 transition-colors cursor-pointer"
                      >
                        <div className="w-24 aspect-video rounded overflow-hidden bg-slate-900 shrink-0">
                          <SafeImage
                            src={
                              nextVid.thumbnailUrl ||
                              getVideoThumbnailUrl(nextVid.videoUrl, ASSETS.lectureAlgorithms)
                            }
                            alt={nextVid.title}
                            fallbackTitle={nextVid.courseName}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-[#0B192C] dark:text-white line-clamp-2 leading-snug">
                            {nextVid.title}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 truncate">
                            {nextVid.professorName}
                            {nextVid.durationLabel ? ` · ${nextVid.durationLabel}` : ''}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                )}
              </aside>
            </div>
          </div>
        </div>
      )}

      {/* Real-Time Add / Import Lecture Video Modal */}
      {addModalOpen && canAddVideo && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl max-w-2xl w-full max-h-[92vh] overflow-y-auto p-6">
            <div className="flex items-start justify-between gap-4 mb-5">
              <div>
                <h3 className="font-display text-lg font-semibold text-[#0B192C] dark:text-white">
                  Add or Import Real-Time Lecture Video
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  {isAdmin
                    ? 'Published directly as Approved and streamed live to all students immediately.'
                    : 'Submitted directly to the real-time Admin approval queue.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAddModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-800 dark:hover:text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {courses.length === 0 ? (
              <div className="bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-lg p-5 text-center space-y-3">
                <p className="text-sm font-medium text-[#0B192C] dark:text-white">
                  No degree branch courses in Firestore yet
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {isAdmin
                    ? 'Import all 10 degree branches and 11 courses first so your new lecture can attach to a verified course.'
                    : 'Ask a StudySnap Admin to add or import courses before uploading lectures.'}
                </p>
                {isAdmin && (
                  <button
                    type="button"
                    disabled={syncingCatalog}
                    onClick={() => handleSyncCatalog()}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg cursor-pointer"
                  >
                    <Database className="w-4 h-4" />
                    {syncingCatalog ? 'Importing Branches...' : 'Import All Degree Branches Now'}
                  </button>
                )}
              </div>
            ) : (
              <form onSubmit={handleAddVideoSubmit} className="space-y-4">
                {/* Source Mode Toggle */}
                <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800/90 rounded-lg">
                  <button
                    type="button"
                    onClick={() => setSourceMode('url')}
                    className={`inline-flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                      sourceMode === 'url'
                        ? 'bg-white dark:bg-[#0F1B2D] text-[#0B192C] dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Link2 className="w-3.5 h-3.5" />
                    Import YouTube / Vimeo URL
                  </button>
                  <button
                    type="button"
                    onClick={() => setSourceMode('file')}
                    className={`inline-flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                      sourceMode === 'file'
                        ? 'bg-white dark:bg-[#0F1B2D] text-[#0B192C] dark:text-white shadow-xs'
                        : 'text-slate-600 dark:text-slate-300'
                    }`}
                  >
                    <Film className="w-3.5 h-3.5" />
                    Upload Video File
                  </button>
                </div>

                {sourceMode === 'url' ? (
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                      YouTube or Vimeo Lecture URL
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="url"
                        value={vidUrl}
                        onChange={(e) => {
                          setVidUrl(e.target.value);
                          setUploadedVidName('');
                          setUploadedVidSize(0);
                        }}
                        required
                        maxLength={SCHEMA_LIMITS.urlMax}
                        placeholder="https://www.youtube.com/watch?v=..."
                        className="flex-1 px-3 py-2 text-sm bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                      />
                      <button
                        type="button"
                        disabled={fetchingMeta || !vidUrl.trim()}
                        onClick={handleFetchMeta}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-teal-700 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/50 hover:bg-teal-100 dark:hover:bg-teal-900/60 disabled:opacity-50 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        {fetchingMeta ? 'Fetching...' : 'Fetch Info'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="border border-dashed border-slate-300 dark:border-slate-700 rounded-lg p-4 bg-slate-50 dark:bg-slate-900/60">
                    {uploadedVidName ? (
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="min-w-0">
                          <p className="font-mono text-slate-800 dark:text-slate-100 truncate">{uploadedVidName}</p>
                          <p className="text-slate-500 dark:text-slate-400">{formatFileSize(uploadedVidSize)}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setVidUrl('');
                            setUploadedVidName('');
                            setUploadedVidSize(0);
                          }}
                          className="text-red-700 dark:text-red-400 hover:underline shrink-0 cursor-pointer"
                        >
                          Remove
                        </button>
                      </div>
                    ) : (
                      <label className="flex flex-col items-center justify-center gap-1.5 text-center cursor-pointer py-2">
                        <Film className="w-5 h-5 text-teal-700 dark:text-teal-400" />
                        <span className="text-xs font-medium text-slate-800 dark:text-slate-100">
                          {uploadingVideoFile
                            ? 'Uploading video file...'
                            : 'Click to upload MP4, WebM, OGG, or MOV (up to 100 MB)'}
                        </span>
                        <input
                          type="file"
                          accept="video/mp4,video/webm,video/ogg,video/quicktime,.mp4,.webm,.ogg,.mov"
                          disabled={uploadingVideoFile}
                          onChange={handleVideoFilePick}
                          className="hidden"
                        />
                      </label>
                    )}
                  </div>
                )}

                {/* Instant Live Player Preview */}
                {(previewEmbedUrl || (vidUrl && isDirectVideoFile(vidUrl))) && (
                  <div className="rounded-lg overflow-hidden bg-slate-950 aspect-video border border-slate-200 dark:border-slate-800">
                    {previewEmbedUrl ? (
                      <iframe
                        src={previewEmbedUrl}
                        title="Lecture preview"
                        className="w-full h-full"
                        allowFullScreen
                      />
                    ) : (
                      <video src={vidUrl} controls className="w-full h-full" />
                    )}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                    Degree Branch & Course
                  </label>
                  <select
                    value={vidCourseId}
                    onChange={(e) => setVidCourseId(e.target.value)}
                    required
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    <option value="">Select branch course</option>
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.degreeCategory || 'B.Tech / B.E'} · {c.branch || 'CSE'} — {c.code} ·{' '}
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                    Lecture Title
                  </label>
                  <input
                    type="text"
                    value={vidTitle}
                    onChange={(e) => setVidTitle(e.target.value)}
                    required
                    minLength={3}
                    maxLength={SCHEMA_LIMITS.titleMax}
                    placeholder="e.g., Graph Shortest Paths & Dijkstra Walkthrough"
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                      Instructor / Channel (optional)
                    </label>
                    <input
                      type="text"
                      value={vidInstructor}
                      onChange={(e) => setVidInstructor(e.target.value)}
                      maxLength={SCHEMA_LIMITS.displayNameMax}
                      placeholder={profile.displayName}
                      className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                      Duration
                    </label>
                    <input
                      type="text"
                      value={vidDuration}
                      onChange={(e) => setVidDuration(e.target.value)}
                      maxLength={24}
                      placeholder="28 min"
                      className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                    Syllabus Description
                  </label>
                  <textarea
                    value={vidDesc}
                    onChange={(e) => setVidDesc(e.target.value)}
                    required
                    rows={3}
                    maxLength={SCHEMA_LIMITS.videoDescMax}
                    placeholder="Key concepts, equations, or exam topics covered..."
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    onClick={() => setAddModalOpen(false)}
                    className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60 rounded-lg cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submittingVideo || uploadingVideoFile}
                    className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg cursor-pointer"
                  >
                    {submittingVideo
                      ? 'Publishing...'
                      : isAdmin
                        ? 'Publish Live Now'
                        : 'Submit for Review'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
