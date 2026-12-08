import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownUp,
  BookOpen,
  Building2,
  Download,
  ExternalLink,
  FileText,
  FolderPlus,
  Layers,
  Paperclip,
  Pencil,
  Plus,
  Search,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  bootstrapCampusCollegesAndCourses,
  createCourse,
  deleteStudyMaterial,
  recordMaterialDownload,
  updateStudyMaterial,
  uploadStudyMaterial,
} from '../lib/studyService';
import { DEGREE_BRANCHES, DEGREE_CATEGORIES } from '../lib/degreeCatalog';
import { formatFileSize, uploadMaterialFile } from '../lib/uploadService';
import {
  formatTimestamp,
  SCHEMA_LIMITS,
  type College,
  type Course,
  type MaterialType,
  type PublicProfile,
  type StudyMaterial,
} from '../types/studysnap';

interface LibraryViewProps {
  profile: PublicProfile;
  colleges: College[];
  courses: Course[];
  materials: StudyMaterial[];
  onRefresh: () => void;
  onNavigateAdmin?: () => void;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}

type SortMode = 'newest' | 'downloads' | 'title';

const MATERIAL_TYPES: { value: MaterialType | 'all'; label: string }[] = [
  { value: 'all', label: 'All Types' },
  { value: 'notes', label: 'Notes' },
  { value: 'slides', label: 'Slides' },
  { value: 'paper', label: 'Past Papers' },
  { value: 'guide', label: 'Lab Guides' },
];

const TYPE_LABELS: Record<MaterialType, string> = {
  notes: 'Revision Notes',
  slides: 'Slide Deck',
  paper: 'Past Paper',
  guide: 'Lab Guide',
};

function isPdfResource(url?: string, mimeType?: string): boolean {
  if (mimeType && mimeType.toLowerCase() === 'application/pdf') return true;
  return Boolean(url && /\.pdf(\?.*)?$/i.test(url));
}

function isImageResource(url?: string, mimeType?: string): boolean {
  if (mimeType && mimeType.toLowerCase().startsWith('image/')) return true;
  return Boolean(url && /\.(png|jpe?g|webp|gif)(\?.*)?$/i.test(url));
}

function isTextResource(url?: string, mimeType?: string): boolean {
  if (mimeType && (mimeType.startsWith('text/') || mimeType === 'text/markdown')) return true;
  return Boolean(url && /\.(txt|md)(\?.*)?$/i.test(url));
}

function titleFromFilename(name: string): string {
  return name
    .replace(/\.[^.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, SCHEMA_LIMITS.titleMax);
}

export function LibraryView({
  profile,
  colleges,
  courses,
  materials,
  onRefresh,
  onNavigateAdmin,
  onToast,
}: LibraryViewProps) {
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<MaterialType | 'all'>('all');
  const [collegeFilter, setCollegeFilter] = useState('all');
  const [branchFilter, setBranchFilter] = useState('all');
  const [courseFilter, setCourseFilter] = useState('all');
  const [sortBy, setSortBy] = useState<SortMode>('newest');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingMaterial, setEditingMaterial] = useState<StudyMaterial | null>(null);
  const [activeMaterialId, setActiveMaterialId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [uploadedTextPreview, setUploadedTextPreview] = useState<string | null>(null);

  // Quick-add course modal (admin)
  const [courseModalOpen, setCourseModalOpen] = useState(false);
  const [newCourseCollegeId, setNewCourseCollegeId] = useState('');
  const [newCourseName, setNewCourseName] = useState('');
  const [newCourseCode, setNewCourseCode] = useState('');
  const [newCourseDegree, setNewCourseDegree] = useState<string>(DEGREE_CATEGORIES[0]);
  const [newCourseBranch, setNewCourseBranch] = useState<string>(DEGREE_BRANCHES[0]?.code || 'CSE');
  const [newCourseDesc, setNewCourseDesc] = useState('');
  const [creatingCourse, setCreatingCourse] = useState(false);
  const [seedingCatalog, setSeedingCatalog] = useState(false);

  // Material form fields
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [content, setContent] = useState('');
  const [resourceUrl, setResourceUrl] = useState('');
  const [fileName, setFileName] = useState('');
  const [mimeType, setMimeType] = useState('');
  const [fileSize, setFileSize] = useState(0);
  const [resourceType, setResourceType] = useState<MaterialType>('notes');
  const [selectedCourseId, setSelectedCourseId] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Keep course/college dropdowns synced when live Firestore data arrives
  useEffect(() => {
    if (!selectedCourseId && courses.length > 0) {
      setSelectedCourseId(courses[0].id);
    }
  }, [courses, selectedCourseId]);

  useEffect(() => {
    if (!newCourseCollegeId && colleges.length > 0) {
      setNewCourseCollegeId(colleges[0].id);
    }
  }, [colleges, newCourseCollegeId]);

  const activeMaterial = useMemo(
    () => (activeMaterialId ? materials.find((m) => m.id === activeMaterialId) || null : null),
    [activeMaterialId, materials],
  );

  // Fetch inline preview for uploaded .txt / .md files stored on server
  useEffect(() => {
    let cancelled = false;
    setUploadedTextPreview(null);
    if (
      !activeMaterial?.resourceUrl ||
      !activeMaterial.resourceUrl.startsWith('/uploads/') ||
      !isTextResource(activeMaterial.resourceUrl, activeMaterial.mimeType)
    ) {
      return;
    }

    fetch(activeMaterial.resourceUrl)
      .then((res) => (res.ok ? res.text() : Promise.reject(new Error('Failed to load preview'))))
      .then((text) => {
        if (!cancelled) setUploadedTextPreview(text.slice(0, 12000));
      })
      .catch(() => {
        if (!cancelled) setUploadedTextPreview(null);
      });

    return () => {
      cancelled = true;
    };
  }, [activeMaterial]);

  const availableBranches = useMemo(() => {
    const set = new Set<string>();
    for (const c of courses) {
      if (collegeFilter !== 'all' && c.collegeId !== collegeFilter) continue;
      if (c.branch) set.add(c.branch);
    }
    return Array.from(set).sort();
  }, [courses, collegeFilter]);

  const courseLookup = useMemo(() => {
    const map = new Map<string, Course>();
    for (const c of courses) {
      map.set(c.id, c);
    }
    return map;
  }, [courses]);

  const visibleCourseOptions = useMemo(
    () =>
      courses.filter((c) => {
        if (collegeFilter !== 'all' && c.collegeId !== collegeFilter) return false;
        if (branchFilter !== 'all' && c.branch !== branchFilter) return false;
        return true;
      }),
    [courses, collegeFilter, branchFilter],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = materials.filter((m) => {
      if (typeFilter !== 'all' && m.resourceType !== typeFilter) return false;
      if (collegeFilter !== 'all' && m.collegeId !== collegeFilter) return false;
      const courseMeta = courseLookup.get(m.courseId);
      if (branchFilter !== 'all' && courseMeta?.branch !== branchFilter) return false;
      if (courseFilter !== 'all' && m.courseId !== courseFilter) return false;
      if (
        q &&
        !m.title.toLowerCase().includes(q) &&
        !m.description.toLowerCase().includes(q) &&
        !m.courseName.toLowerCase().includes(q) &&
        !m.authorName.toLowerCase().includes(q) &&
        !(m.fileName || '').toLowerCase().includes(q) &&
        !(courseMeta?.code || '').toLowerCase().includes(q) &&
        !(courseMeta?.branch || '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'downloads') {
        return (b.downloadsCount || 0) - (a.downloadsCount || 0);
      }
      if (sortBy === 'title') {
        return a.title.localeCompare(b.title);
      }
      return (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0);
    });
  }, [materials, search, typeFilter, collegeFilter, branchFilter, courseFilter, sortBy, courseLookup]);

  const hasActiveFilters =
    search.trim().length > 0 ||
    typeFilter !== 'all' ||
    collegeFilter !== 'all' ||
    branchFilter !== 'all' ||
    courseFilter !== 'all';

  const stats = useMemo(() => {
    let totalDownloads = 0;
    let uploadedFiles = 0;
    for (const m of materials) {
      totalDownloads += m.downloadsCount || 0;
      if (m.fileName || m.resourceUrl?.startsWith('/uploads/')) uploadedFiles += 1;
    }
    return {
      totalMaterials: materials.length,
      uploadedFiles,
      totalDownloads,
    };
  }, [materials]);

  const resetForm = () => {
    setEditingMaterial(null);
    setTitle('');
    setDescription('');
    setContent('');
    setResourceUrl('');
    setFileName('');
    setMimeType('');
    setFileSize(0);
    setResourceType('notes');
    setSelectedCourseId(courses[0]?.id || '');
    setDragActive(false);
  };

  const openCreateModal = () => {
    resetForm();
    if (courseFilter !== 'all') {
      setSelectedCourseId(courseFilter);
    } else if (courses[0]) {
      setSelectedCourseId(courses[0].id);
    }
    setModalOpen(true);
  };

  const openEditModal = (mat: StudyMaterial) => {
    setEditingMaterial(mat);
    setTitle(mat.title);
    setDescription(mat.description);
    setContent(mat.content || '');
    setResourceUrl(mat.resourceUrl || '');
    setFileName(mat.fileName || '');
    setMimeType(mat.mimeType || '');
    setFileSize(mat.fileSize || 0);
    setResourceType(mat.resourceType);
    setSelectedCourseId(mat.courseId);
    setModalOpen(true);
  };

  const uploadSelectedFile = async (file: File) => {
    setUploadingFile(true);
    try {
      const uploaded = await uploadMaterialFile(file);
      setResourceUrl(uploaded.url);
      setFileName(uploaded.fileName);
      setMimeType(uploaded.mimeType);
      setFileSize(uploaded.fileSize);
      setTitle((prev) => (prev.trim().length >= 3 ? prev : titleFromFilename(uploaded.fileName)));
      onToast(`Uploaded ${uploaded.fileName} (${formatFileSize(uploaded.fileSize)}).`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'File upload failed', 'error');
    } finally {
      setUploadingFile(false);
    }
  };

  const handleFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await uploadSelectedFile(file);
    e.target.value = '';
  };

  const handleDropFile = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    if (uploadingFile) return;
    const file = e.dataTransfer.files?.[0];
    if (file) {
      await uploadSelectedFile(file);
    }
  };

  const handleBootstrapCatalog = async () => {
    setSeedingCatalog(true);
    try {
      const result = await bootstrapCampusCollegesAndCourses(profile);
      if (result.collegeCreated || result.coursesAdded > 0) {
        onToast(
          `Campus catalog initialized (${result.coursesAdded} degree-branch courses ready for uploads).`,
        );
      } else {
        onToast('Campus catalog courses are already loaded.');
      }
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not initialize campus catalog', 'error');
    } finally {
      setSeedingCatalog(false);
    }
  };

  const handleQuickCreateCourse = async (e: React.FormEvent) => {
    e.preventDefault();
    const college = colleges.find((c) => c.id === newCourseCollegeId);
    if (!college) {
      onToast('Initialize a college first before adding a course.', 'error');
      return;
    }
    if (newCourseName.trim().length < 2 || newCourseCode.trim().length < 2) {
      onToast('Enter a valid course name and code (e.g., CS-405).', 'error');
      return;
    }
    setCreatingCourse(true);
    try {
      await createCourse(profile.uid, {
        name: newCourseName,
        code: newCourseCode,
        collegeId: college.id,
        collegeName: college.name,
        degreeCategory: newCourseDegree,
        branch: newCourseBranch,
        description: newCourseDesc,
      });
      setNewCourseName('');
      setNewCourseCode('');
      setNewCourseDesc('');
      setCourseModalOpen(false);
      onToast(`Course "${newCourseCode.toUpperCase()}" created in Firestore.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not create course', 'error');
    } finally {
      setCreatingCourse(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (title.trim().length < SCHEMA_LIMITS.titleMin) {
      onToast('Title must be at least 3 characters.', 'error');
      return;
    }
    if (!fileName && !content.trim() && !resourceUrl.trim()) {
      onToast('Attach a file, write study notes, or add a reference URL before publishing.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      if (editingMaterial) {
        await updateStudyMaterial(editingMaterial.id, {
          title,
          description,
          content,
          resourceUrl,
          fileName,
          mimeType,
          fileSize,
          resourceType,
        });
        onToast('Study material updated.');
      } else {
        const course = courses.find((c) => c.id === (selectedCourseId || courses[0]?.id));
        if (!course) {
          onToast('No course selected. Initialize campus courses or add a course first.', 'error');
          setSubmitting(false);
          return;
        }
        await uploadStudyMaterial(profile.uid, {
          title,
          description,
          content,
          resourceUrl,
          fileName,
          mimeType,
          fileSize,
          resourceType,
          collegeId: course.collegeId,
          courseId: course.id,
          courseName: course.name,
        });
        onToast('Study material published! Earned +5 StudyTokens.');
      }

      resetForm();
      setModalOpen(false);
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to save material', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDownloadMaterial = async (mat: StudyMaterial) => {
    try {
      await recordMaterialDownload(mat);
    } catch {
      // non-blocking counter update
    }

    if (mat.resourceUrl && mat.resourceUrl.startsWith('/uploads/')) {
      const link = document.createElement('a');
      link.href = mat.resourceUrl;
      link.download = mat.fileName || `${mat.title.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      onToast(`Downloading ${mat.fileName || 'study file'}.`);
      return;
    }

    const body = `# ${mat.title}\nCourse: ${mat.courseName}\nAuthor: ${mat.authorName}\nType: ${TYPE_LABELS[mat.resourceType]}\n\n## Summary\n${mat.description}\n\n${mat.content ? `## Study Notes\n${mat.content}` : ''}${mat.resourceUrl ? `\n\nReference Link: ${mat.resourceUrl}` : ''}`;
    const blob = new Blob([body], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${mat.title.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.md`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onToast('Downloaded study sheet.');
  };

  const handleDelete = async (mat: StudyMaterial) => {
    try {
      await deleteStudyMaterial(mat.id);
      onToast('Study material deleted.');
      setConfirmDeleteId(null);
      if (activeMaterialId === mat.id) setActiveMaterialId(null);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Delete failed', 'error');
    }
  };

  const clearFilters = () => {
    setSearch('');
    setTypeFilter('all');
    setCollegeFilter('all');
    setBranchFilter('all');
    setCourseFilter('all');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#0B192C] dark:text-white">
            Study Library
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Uploaded PDFs, slide decks, past papers, and revision notes across{' '}
            <span className="font-semibold text-[#0B192C] dark:text-white tabular-nums">
              {colleges.length}
            </span>{' '}
            {colleges.length === 1 ? 'college' : 'colleges'} and{' '}
            <span className="font-semibold text-[#0B192C] dark:text-white tabular-nums">
              {courses.length}
            </span>{' '}
            {courses.length === 1 ? 'course' : 'courses'}.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {profile.role === 'admin' && courses.length > 0 && (
            <button
              type="button"
              onClick={() => setCourseModalOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-sm font-medium text-[#0B192C] dark:text-slate-100 bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/70 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              <FolderPlus className="w-4 h-4 text-teal-700 dark:text-teal-400" />
              Add Course
            </button>
          )}
          <button
            type="button"
            onClick={openCreateModal}
            disabled={courses.length === 0}
            title={
              courses.length === 0
                ? 'Initialize campus courses first to publish study materials'
                : 'Publish PDF, slides, past paper, or notes (+5 StudyTokens)'
            }
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Upload Material (+5 Tokens)
          </button>
        </div>
      </div>

      {/* KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Published Materials</span>
            <BookOpen className="w-4 h-4 text-teal-700 dark:text-teal-400" />
          </div>
          <p className="font-display text-2xl font-bold text-[#0B192C] dark:text-white mt-1.5 tabular-nums">
            {stats.totalMaterials}
          </p>
        </div>

        <div className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Campus Courses</span>
            <Building2 className="w-4 h-4 text-teal-700 dark:text-teal-400" />
          </div>
          <p className="font-display text-2xl font-bold text-[#0B192C] dark:text-white mt-1.5 tabular-nums">
            {courses.length}
            <span className="text-xs font-normal text-slate-500 dark:text-slate-400 ml-1.5">
              in {colleges.length} {colleges.length === 1 ? 'college' : 'colleges'}
            </span>
          </p>
        </div>

        <div className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Uploaded Documents</span>
            <Paperclip className="w-4 h-4 text-teal-700 dark:text-teal-400" />
          </div>
          <p className="font-display text-2xl font-bold text-[#0B192C] dark:text-white mt-1.5 tabular-nums">
            {stats.uploadedFiles}
          </p>
        </div>

        <div className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl p-4">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
            <span>Total Downloads</span>
            <Download className="w-4 h-4 text-amber-600 dark:text-amber-400" />
          </div>
          <p className="font-display text-2xl font-bold text-[#0B192C] dark:text-white mt-1.5 tabular-nums">
            {stats.totalDownloads}
          </p>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="space-y-3 bg-white dark:bg-[#0F1B2D] p-4 border border-slate-200 dark:border-slate-800 rounded-xl">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search notes, files, authors, courses, or topics..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:bg-white dark:focus:bg-[#0F1B2D] focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/90 rounded-lg overflow-x-auto">
            {MATERIAL_TYPES.map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => setTypeFilter(tab.value)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  typeFilter === tab.value
                    ? 'bg-white dark:bg-[#0F1B2D] text-[#0B192C] dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:text-[#0B192C] dark:hover:text-white'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-slate-100 dark:border-slate-800/80">
          <div className="flex flex-wrap items-center gap-2.5">
            {colleges.length > 1 && (
              <select
                value={collegeFilter}
                onChange={(e) => {
                  setCollegeFilter(e.target.value);
                  setBranchFilter('all');
                  setCourseFilter('all');
                }}
                aria-label="Filter by college"
                className="px-3 py-1.5 text-xs font-medium bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value="all">All Colleges ({colleges.length})</option>
                {colleges.map((col) => (
                  <option key={col.id} value={col.id}>
                    {col.code} · {col.name}
                  </option>
                ))}
              </select>
            )}

            {availableBranches.length > 0 && (
              <select
                value={branchFilter}
                onChange={(e) => {
                  setBranchFilter(e.target.value);
                  setCourseFilter('all');
                }}
                aria-label="Filter by branch"
                className="px-3 py-1.5 text-xs font-medium bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value="all">All Branches ({availableBranches.length})</option>
                {availableBranches.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            )}

            <select
              value={courseFilter}
              onChange={(e) => setCourseFilter(e.target.value)}
              aria-label="Filter by course"
              className="px-3 py-1.5 text-xs font-medium bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600 max-w-xs"
            >
              <option value="all">All Courses ({visibleCourseOptions.length})</option>
              {visibleCourseOptions.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.branch ? `${c.branch} · ` : ''}
                  {c.code} · {c.name}
                </option>
              ))}
            </select>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="text-xs font-medium text-teal-700 dark:text-teal-400 hover:underline px-1.5 cursor-pointer"
              >
                Reset filters
              </button>
            )}
          </div>

          <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <ArrowDownUp className="w-3.5 h-3.5" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortMode)}
              aria-label="Sort study materials"
              className="px-2.5 py-1.5 text-xs font-medium bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-lg text-slate-800 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-teal-600"
            >
              <option value="newest">Newest First</option>
              <option value="downloads">Most Downloaded</option>
              <option value="title">Title A–Z</option>
            </select>
          </div>
        </div>
      </div>

      {/* Materials Grid or Actionable Empty State */}
      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center">
          <div className="w-12 h-12 rounded-xl bg-teal-50 dark:bg-teal-950/60 border border-teal-200/70 dark:border-teal-800/60 flex items-center justify-center mx-auto mb-3.5">
            <BookOpen className="w-6 h-6 text-teal-700 dark:text-teal-400" />
          </div>

          {courses.length === 0 ? (
            <>
              <h3 className="font-display text-lg font-semibold text-[#0B192C] dark:text-white mb-1">
                Initialize Campus Colleges &amp; Courses
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 mb-5 max-w-md mx-auto">
                Load the campus university and 11 degree-branch courses in one click so you can
                upload PDFs, slide decks, past papers, and revision notes right away.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  disabled={seedingCatalog}
                  onClick={handleBootstrapCatalog}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                >
                  <Layers className="w-4 h-4" />
                  {seedingCatalog ? 'Initializing Courses...' : 'Load Campus Catalog (11 Courses)'}
                </button>
                {profile.role === 'admin' && onNavigateAdmin && (
                  <button
                    type="button"
                    onClick={onNavigateAdmin}
                    className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#0B192C] dark:text-slate-100 bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/70 rounded-lg transition-colors cursor-pointer"
                  >
                    <ShieldCheck className="w-4 h-4 text-teal-700 dark:text-teal-400" />
                    Open Admin Console
                  </button>
                )}
              </div>
            </>
          ) : hasActiveFilters ? (
            <>
              <h3 className="font-display text-lg font-semibold text-[#0B192C] dark:text-white mb-1">
                No study materials match your filters
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 mb-5 max-w-md mx-auto">
                Try clearing your search or selecting another branch or resource type, or upload a
                new material for this course.
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={clearFilters}
                  className="px-4 py-2 text-sm font-medium text-[#0B192C] dark:text-slate-100 bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/70 rounded-lg cursor-pointer"
                >
                  Clear All Filters
                </button>
                <button
                  type="button"
                  onClick={openCreateModal}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  Upload Material (+5 Tokens)
                </button>
              </div>
            </>
          ) : (
            <>
              <h3 className="font-display text-lg font-semibold text-[#0B192C] dark:text-white mb-1">
                Be the first to publish to the Study Library
              </h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 mb-5 max-w-md mx-auto">
                All {courses.length} campus courses are ready. Upload a PDF, slide deck, past exam
                paper, lab guide, or written revision sheet and earn +5 StudyTokens.
              </p>
              <button
                type="button"
                onClick={openCreateModal}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg transition-colors cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                Upload First Study Material (+5 Tokens)
              </button>
            </>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((mat) => {
            const canEditOrDelete = mat.authorId === profile.uid || profile.role === 'admin';
            const courseMeta = courseLookup.get(mat.courseId);
            const isConfirmingDelete = confirmDeleteId === mat.id;

            return (
              <article
                key={mat.id}
                className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl p-5 flex flex-col justify-between hover:border-teal-300 dark:hover:border-teal-800 transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400 mb-2">
                    <span className="truncate">
                      <span className="font-semibold text-teal-700 dark:text-teal-400">
                        {TYPE_LABELS[mat.resourceType]}
                      </span>
                      {courseMeta?.branch && (
                        <>
                          <span aria-hidden="true"> · </span>
                          <span>{courseMeta.branch}</span>
                        </>
                      )}
                    </span>
                    {courseMeta?.code && (
                      <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                        {courseMeta.code}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setActiveMaterialId(mat.id)}
                    className="text-left group cursor-pointer"
                  >
                    <h3 className="font-display text-base font-semibold text-[#0B192C] dark:text-white group-hover:text-teal-700 dark:group-hover:text-teal-400 leading-snug mb-1.5 transition-colors">
                      {mat.title}
                    </h3>
                  </button>

                  <p className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2 truncate">
                    {mat.courseName}
                  </p>

                  <p className="text-sm text-slate-600 dark:text-slate-300 line-clamp-3 leading-relaxed mb-3">
                    {mat.description}
                  </p>

                  {mat.fileName && (
                    <div className="inline-flex items-center gap-1.5 text-xs font-mono text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 rounded-md px-2.5 py-1 mb-3 max-w-full">
                      <Paperclip className="w-3.5 h-3.5 text-teal-700 dark:text-teal-400 shrink-0" />
                      <span className="truncate">{mat.fileName}</span>
                      {mat.fileSize ? (
                        <span className="text-slate-400 shrink-0">
                          ({formatFileSize(mat.fileSize)})
                        </span>
                      ) : null}
                    </div>
                  )}
                </div>

                <div className="pt-3.5 border-t border-slate-100 dark:border-slate-800/80">
                  <div className="text-xs text-slate-500 dark:text-slate-400 mb-3 flex items-center justify-between gap-2">
                    <span className="truncate">By {mat.authorName}</span>
                    <span className="font-mono tabular-nums shrink-0">
                      {mat.downloadsCount} dl · {formatTimestamp(mat.createdAt)}
                    </span>
                  </div>

                  {isConfirmingDelete ? (
                    <div className="flex items-center justify-between gap-2 bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 rounded-lg px-2.5 py-1.5">
                      <span className="text-xs font-medium text-red-800 dark:text-red-200">
                        Delete material?
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1 text-xs font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-700 rounded cursor-pointer"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(mat)}
                          className="px-2 py-1 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded cursor-pointer"
                        >
                          Confirm
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveMaterialId(mat.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-teal-700 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/50 hover:bg-teal-100 dark:hover:bg-teal-900/60 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                      >
                        <FileText className="w-3.5 h-3.5" />
                        Open Material
                      </button>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleDownloadMaterial(mat)}
                          className="p-1.5 text-slate-600 dark:text-slate-300 hover:text-[#0B192C] dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
                          title="Download File / Study Sheet"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                        {canEditOrDelete && (
                          <>
                            <button
                              type="button"
                              onClick={() => openEditModal(mat)}
                              className="p-1.5 text-slate-500 dark:text-slate-400 hover:text-teal-700 dark:hover:text-teal-300 hover:bg-teal-50 dark:hover:bg-teal-950/50 rounded-lg cursor-pointer"
                              title="Edit material"
                            >
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(mat.id)}
                              className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-lg cursor-pointer"
                              title="Delete material"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Material Reader Modal (live-synced via activeMaterialId) */}
      {activeMaterial && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl max-w-3xl w-full max-h-[88vh] flex flex-col overflow-hidden shadow-xl">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-start justify-between gap-4">
              <div className="min-w-0">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  <span className="font-semibold text-teal-700 dark:text-teal-400">
                    {TYPE_LABELS[activeMaterial.resourceType]}
                  </span>
                  {' · '}
                  {activeMaterial.courseName}
                  {' · By '}
                  {activeMaterial.authorName}
                  {activeMaterial.fileSize ? ` · ${formatFileSize(activeMaterial.fileSize)}` : ''}
                  {' · '}
                  <span className="font-mono tabular-nums">
                    {activeMaterial.downloadsCount} downloads
                  </span>
                </p>
                <h3 className="font-display text-xl font-semibold text-[#0B192C] dark:text-white mt-0.5 truncate">
                  {activeMaterial.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setActiveMaterialId(null)}
                className="p-1.5 text-slate-400 hover:text-slate-800 dark:hover:text-white rounded-lg cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-4">
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                {activeMaterial.description}
              </p>

              {/* Inline PDF Viewer */}
              {activeMaterial.resourceUrl &&
                isPdfResource(activeMaterial.resourceUrl, activeMaterial.mimeType) && (
                  <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden bg-slate-100 dark:bg-slate-800/90 h-[440px]">
                    <iframe
                      src={activeMaterial.resourceUrl}
                      title={activeMaterial.fileName || activeMaterial.title}
                      className="w-full h-full"
                    />
                  </div>
                )}

              {/* Inline Image Viewer */}
              {activeMaterial.resourceUrl &&
                isImageResource(activeMaterial.resourceUrl, activeMaterial.mimeType) && (
                  <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden bg-slate-50 dark:bg-slate-900/60 p-2">
                    <img
                      src={activeMaterial.resourceUrl}
                      alt={activeMaterial.fileName || activeMaterial.title}
                      className="max-h-[440px] mx-auto rounded-md object-contain"
                    />
                  </div>
                )}

              {/* Inline Text/Markdown Uploaded File Preview */}
              {uploadedTextPreview && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                    Attached Document Preview ({activeMaterial.fileName})
                  </p>
                  <pre className="whitespace-pre-wrap font-mono text-xs text-slate-800 dark:text-slate-100 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-lg p-4 leading-relaxed max-h-80 overflow-y-auto">
                    {uploadedTextPreview}
                  </pre>
                </div>
              )}

              {activeMaterial.content && (
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400 mb-1.5">
                    Revision Notes
                  </p>
                  <pre className="whitespace-pre-wrap font-sans text-sm text-slate-800 dark:text-slate-100 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-lg p-5 leading-relaxed">
                    {activeMaterial.content}
                  </pre>
                </div>
              )}

              {activeMaterial.resourceUrl && (
                <div className="pt-1">
                  <a
                    href={activeMaterial.resourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 text-sm font-medium text-teal-700 dark:text-teal-400 hover:underline"
                  >
                    {activeMaterial.fileName
                      ? `Open ${activeMaterial.fileName} in new tab`
                      : 'Open Linked Resource'}
                    <ExternalLink className="w-4 h-4" />
                  </a>
                </div>
              )}
            </div>

            <div className="px-6 py-4 border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 flex items-center justify-between gap-3">
              <span className="text-xs text-slate-500 dark:text-slate-400">
                Published {formatTimestamp(activeMaterial.createdAt)}
              </span>
              <div className="flex items-center gap-2.5">
                {(activeMaterial.authorId === profile.uid || profile.role === 'admin') && (
                  <button
                    type="button"
                    onClick={() => openEditModal(activeMaterial)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-medium text-[#0B192C] dark:text-slate-100 bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg cursor-pointer"
                  >
                    <Pencil className="w-4 h-4" />
                    Edit
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleDownloadMaterial(activeMaterial)}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  {activeMaterial.resourceUrl?.startsWith('/uploads/')
                    ? `Download ${activeMaterial.fileName || 'File'}`
                    : 'Download Study Sheet'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Upload / Edit Material Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl max-w-lg w-full max-h-[92vh] overflow-y-auto p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-display text-lg font-semibold text-[#0B192C] dark:text-white">
                  {editingMaterial ? 'Edit Study Material' : 'Upload Study Material'}
                </h3>
                {!editingMaterial && (
                  <p className="text-xs text-amber-700 dark:text-amber-400 flex items-center gap-1 mt-0.5 font-medium">
                    <Sparkles className="w-3.5 h-3.5" />
                    Earn +5 StudyTokens instantly upon publishing
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {/* Real Drag-and-Drop File Upload Dropzone */}
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                  Attach Document / PDF / Slides / Image (up to 25 MB)
                </label>
                <div
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragActive(true);
                  }}
                  onDragLeave={() => setDragActive(false)}
                  onDrop={handleDropFile}
                  className={`border border-dashed rounded-lg p-4 transition-colors ${
                    dragActive
                      ? 'border-teal-600 bg-teal-50/70 dark:bg-teal-950/40'
                      : 'border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60'
                  }`}
                >
                  {fileName ? (
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <div className="flex items-center gap-2 min-w-0">
                        <Paperclip className="w-4 h-4 text-teal-700 dark:text-teal-400 shrink-0" />
                        <span className="font-mono text-slate-800 dark:text-slate-100 truncate">
                          {fileName}
                        </span>
                        {fileSize > 0 && (
                          <span className="text-slate-500 dark:text-slate-400 shrink-0">
                            ({formatFileSize(fileSize)})
                          </span>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setResourceUrl('');
                          setFileName('');
                          setMimeType('');
                          setFileSize(0);
                        }}
                        className="text-red-700 dark:text-red-400 hover:underline shrink-0 cursor-pointer"
                      >
                        Remove
                      </button>
                    </div>
                  ) : (
                    <label className="flex flex-col items-center justify-center gap-1.5 text-center cursor-pointer py-1">
                      <Upload className="w-5 h-5 text-teal-700 dark:text-teal-400" />
                      <span className="text-xs font-medium text-slate-800 dark:text-slate-100">
                        {uploadingFile
                          ? 'Uploading file to server...'
                          : 'Drag & drop or click to upload PDF, DOCX, PPTX, TXT, MD, or Image'}
                      </span>
                      <input
                        type="file"
                        accept=".pdf,.doc,.docx,.ppt,.pptx,.txt,.md,.png,.jpg,.jpeg,.webp"
                        disabled={uploadingFile}
                        onChange={handleFilePick}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                  Title
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  required
                  minLength={SCHEMA_LIMITS.titleMin}
                  maxLength={SCHEMA_LIMITS.titleMax}
                  placeholder="e.g., Operating Systems Deadlock Summary"
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                    Course
                  </label>
                  <select
                    value={selectedCourseId}
                    onChange={(e) => setSelectedCourseId(e.target.value)}
                    required
                    disabled={Boolean(editingMaterial)}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 disabled:bg-slate-100 dark:disabled:bg-slate-900 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    <option value="">Select course</option>
                    {courses.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.branch ? `${c.branch} · ` : ''}
                        {c.code} · {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                    Resource Type
                  </label>
                  <select
                    value={resourceType}
                    onChange={(e) => setResourceType(e.target.value as MaterialType)}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    <option value="notes">Revision Notes</option>
                    <option value="slides">Slide Deck</option>
                    <option value="paper">Past Paper</option>
                    <option value="guide">Lab Guide</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                  Short Summary
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  required
                  rows={2}
                  maxLength={SCHEMA_LIMITS.materialDescMax}
                  placeholder="Key exam topics covered in this document..."
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                  Written Notes Content (optional if file or link attached)
                </label>
                <textarea
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  rows={5}
                  maxLength={SCHEMA_LIMITS.materialContentMax}
                  placeholder="Write or paste formulas, definitions, key proofs, or outline..."
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              {!fileName && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                    Or External Resource URL (optional)
                  </label>
                  <input
                    type="url"
                    value={resourceUrl}
                    onChange={(e) => setResourceUrl(e.target.value)}
                    maxLength={SCHEMA_LIMITS.urlMax}
                    placeholder="https://..."
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800/60 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting || uploadingFile}
                  className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg cursor-pointer"
                >
                  {submitting
                    ? 'Saving...'
                    : editingMaterial
                      ? 'Save Changes'
                      : 'Publish & Earn +5 Tokens'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Add Course Modal (Admin) */}
      {courseModalOpen && profile.role === 'admin' && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-[1px] flex items-center justify-center p-4">
          <div className="bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center justify-between mb-4">
              <h3 className="font-display text-lg font-semibold text-[#0B192C] dark:text-white">
                Add Campus Course
              </h3>
              <button
                type="button"
                onClick={() => setCourseModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleQuickCreateCourse} className="space-y-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                  College
                </label>
                <select
                  value={newCourseCollegeId}
                  onChange={(e) => setNewCourseCollegeId(e.target.value)}
                  required
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  {colleges.map((col) => (
                    <option key={col.id} value={col.id}>
                      {col.code} · {col.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-3 gap-2.5">
                <div className="col-span-1">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                    Code
                  </label>
                  <input
                    type="text"
                    value={newCourseCode}
                    onChange={(e) => setNewCourseCode(e.target.value)}
                    required
                    placeholder="CS-405"
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
                <div className="col-span-2">
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                    Course Name
                  </label>
                  <input
                    type="text"
                    value={newCourseName}
                    onChange={(e) => setNewCourseName(e.target.value)}
                    required
                    placeholder="Distributed Systems"
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                    Degree Category
                  </label>
                  <select
                    value={newCourseDegree}
                    onChange={(e) => setNewCourseDegree(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    {DEGREE_CATEGORIES.map((deg) => (
                      <option key={deg} value={deg}>
                        {deg}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                    Branch
                  </label>
                  <select
                    value={newCourseBranch}
                    onChange={(e) => setNewCourseBranch(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    {DEGREE_BRANCHES.map((b) => (
                      <option key={b.id} value={b.code}>
                        {b.code}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                  Description (optional)
                </label>
                <textarea
                  value={newCourseDesc}
                  onChange={(e) => setNewCourseDesc(e.target.value)}
                  rows={2}
                  maxLength={500}
                  placeholder="Core syllabus topics covered in this course..."
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setCourseModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingCourse}
                  className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg cursor-pointer"
                >
                  {creatingCourse ? 'Creating...' : 'Create Course'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
