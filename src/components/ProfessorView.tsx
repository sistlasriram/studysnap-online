import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Film,
  HelpCircle,
  Link2,
  Plus,
  Sparkles,
  Trash2,
  Upload,
  Video,
  XCircle,
} from 'lucide-react';
import {
  createQuiz,
  deleteLectureVideo,
  deleteQuiz,
  submitLectureVideo,
} from '../lib/studyService';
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
  type Quiz,
  type QuizDifficulty,
  type QuizQuestion,
} from '../types/studysnap';

interface ProfessorViewProps {
  profile: PublicProfile;
  courses: Course[];
  myVideos: LectureVideo[];
  quizzes: Quiz[];
  onRefresh: () => void;
  onToast: (msg: string, tone?: 'success' | 'error') => void;
}

const EMPTY_QUESTION: QuizQuestion = {
  prompt: '',
  options: ['', '', '', ''],
  correctIndex: 0,
  explanation: '',
};

export function ProfessorView({
  profile,
  courses,
  myVideos,
  quizzes,
  onRefresh,
  onToast,
}: ProfessorViewProps) {
  const [tab, setTab] = useState<'videos' | 'quizzes'>('videos');

  // Video upload state
  const [sourceMode, setSourceMode] = useState<'file' | 'url'>('file');
  const [vidTitle, setVidTitle] = useState('');
  const [vidDesc, setVidDesc] = useState('');
  const [vidUrl, setVidUrl] = useState('');
  const [uploadedVidName, setUploadedVidName] = useState('');
  const [uploadedVidSize, setUploadedVidSize] = useState(0);
  const [uploadingVideoFile, setUploadingVideoFile] = useState(false);
  const [vidDuration, setVidDuration] = useState('25 min');
  const [vidCourseId, setVidCourseId] = useState(courses[0]?.id || '');
  const [vidThumb, setVidThumb] = useState<string>(ASSETS.lectureAlgorithms);
  const [fetchingMeta, setFetchingMeta] = useState(false);
  const [submittingVideo, setSubmittingVideo] = useState(false);

  // Quiz builder state
  const [qzTitle, setQzTitle] = useState('');
  const [qzDesc, setQzDesc] = useState('');
  const [qzCourseId, setQzCourseId] = useState(courses[0]?.id || '');
  const [qzDifficulty, setQzDifficulty] = useState<QuizDifficulty>('intermediate');
  const [qzReward, setQzReward] = useState(15);
  const [questions, setQuestions] = useState<QuizQuestion[]>([
    { ...EMPTY_QUESTION, options: ['', '', '', ''] },
  ]);
  const [creatingQuiz, setCreatingQuiz] = useState(false);

  const pendingCount = myVideos.filter((v) => v.status === 'pending').length;
  const approvedCount = myVideos.filter((v) => v.status === 'approved').length;
  const rejectedCount = myVideos.filter((v) => v.status === 'rejected').length;

  const authoredQuizzes = useMemo(
    () =>
      quizzes.filter((q) => q.authorId === profile.uid || profile.role === 'admin'),
    [quizzes, profile.uid, profile.role],
  );

  const handleVideoFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingVideoFile(true);
    try {
      const uploaded = await uploadVideoFile(file);
      setVidUrl(uploaded.url);
      setUploadedVidName(uploaded.fileName);
      setUploadedVidSize(uploaded.fileSize);
      onToast(`Uploaded lecture video ${uploaded.fileName} (${formatFileSize(uploaded.fileSize)}).`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Video file upload failed', 'error');
    } finally {
      setUploadingVideoFile(false);
      e.target.value = '';
    }
  };

  const handleFetchVideoMeta = async () => {
    if (!vidUrl.trim()) {
      onToast('Paste a YouTube or Vimeo lecture URL first.', 'error');
      return;
    }
    setFetchingMeta(true);
    try {
      const meta = await fetchVideoMetadata(vidUrl);
      if (meta.title) setVidTitle(meta.title);
      if (meta.thumbnailUrl) setVidThumb(meta.thumbnailUrl);
      if (!vidDesc.trim() && meta.title) {
        setVidDesc(`Real ${meta.provider} lecture by ${meta.authorName}: ${meta.title}.`);
      }
      onToast(`Loaded lecture info from ${meta.provider}.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Could not fetch video metadata', 'error');
    } finally {
      setFetchingMeta(false);
    }
  };

  const handleVideoSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const course = courses.find((c) => c.id === (vidCourseId || courses[0]?.id));
    if (!course) {
      onToast('Select a valid course first.', 'error');
      return;
    }
    if (!vidUrl.trim()) {
      onToast('Upload a video file or provide a valid video stream URL.', 'error');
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
      });
      onToast(
        profile.role === 'admin'
          ? 'Lecture video published live in real time.'
          : 'Lecture video submitted for Admin review (Status: Pending).',
      );
      setVidTitle('');
      setVidDesc('');
      setVidUrl('');
      setVidThumb(ASSETS.lectureAlgorithms);
      setUploadedVidName('');
      setUploadedVidSize(0);
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Video submission failed', 'error');
    } finally {
      setSubmittingVideo(false);
    }
  };

  const handleDeleteVideo = async (videoId: string) => {
    try {
      await deleteLectureVideo(videoId);
      onToast('Lecture video removed.');
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to delete lecture video', 'error');
    }
  };

  const updateQuestion = (index: number, patch: Partial<QuizQuestion>) => {
    setQuestions((prev) => prev.map((q, i) => (i === index ? { ...q, ...patch } : q)));
  };

  const updateOption = (qIdx: number, optIdx: number, val: string) => {
    setQuestions((prev) =>
      prev.map((q, i) => {
        if (i !== qIdx) return q;
        const nextOpts = [...q.options];
        nextOpts[optIdx] = val;
        return { ...q, options: nextOpts };
      }),
    );
  };

  const handleQuizSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const course = courses.find((c) => c.id === (qzCourseId || courses[0]?.id));
    if (!course) {
      onToast('Select a valid course first.', 'error');
      return;
    }
    const validQuestions = questions.filter(
      (q) => q.prompt.trim().length > 0 && q.options.every((o) => o.trim().length > 0),
    );
    if (validQuestions.length === 0) {
      onToast('Add at least one complete question with all 4 options filled.', 'error');
      return;
    }

    setCreatingQuiz(true);
    try {
      await createQuiz(profile, {
        title: qzTitle,
        description: qzDesc,
        courseId: course.id,
        courseName: course.name,
        degreeCategory: course.degreeCategory || 'B.Tech / B.E',
        branch: course.branch || 'CSE',
        difficulty: qzDifficulty,
        tokenReward: qzReward,
        questions: validQuestions,
      });
      onToast('Course quiz published to students.');
      setQzTitle('');
      setQzDesc('');
      setQuestions([{ ...EMPTY_QUESTION, options: ['', '', '', ''] }]);
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Quiz creation failed', 'error');
    } finally {
      setCreatingQuiz(false);
    }
  };

  const handleDeleteQuiz = async (quizId: string) => {
    try {
      await deleteQuiz(quizId);
      onToast('Course quiz deleted.');
      onRefresh();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to delete quiz', 'error');
    }
  };

  const renderStatusLabel = (status: LectureVideo['status']) => {
    if (status === 'approved') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
          <CheckCircle2 className="w-3.5 h-3.5" />
          Approved
        </span>
      );
    }
    if (status === 'rejected') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-red-700 dark:text-red-400">
          <XCircle className="w-3.5 h-3.5" />
          Rejected
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700 dark:text-amber-400">
        <Clock className="w-3.5 h-3.5" />
        Pending Review
      </span>
    );
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold text-[#0B192C] dark:text-white">Professor Portal</h2>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Upload lecture video recordings or stream links and publish syllabus quizzes.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-slate-800/90 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setTab('videos')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              tab === 'videos' ? 'bg-white dark:bg-[#0F1B2D] text-[#0B192C] dark:text-white shadow-xs' : 'text-slate-600 dark:text-slate-300 hover:text-[#0B192C] dark:hover:text-white'
            }`}
          >
            Lecture Videos ({myVideos.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('quizzes')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
              tab === 'quizzes' ? 'bg-white dark:bg-[#0F1B2D] text-[#0B192C] dark:text-white shadow-xs' : 'text-slate-600 dark:text-slate-300 hover:text-[#0B192C] dark:hover:text-white'
            }`}
          >
            Course Quizzes ({authoredQuizzes.length})
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-3 bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl divide-x divide-slate-200 dark:divide-slate-800">
        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Approved Live</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-emerald-700 dark:text-emerald-400 mt-1">
            {approvedCount}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Pending Review</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-amber-700 dark:text-amber-400 mt-1">
            {pendingCount}
          </p>
        </div>
        <div className="p-5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Rejected</p>
          <p className="font-mono tabular-nums text-2xl font-semibold text-red-700 dark:text-red-400 mt-1">
            {rejectedCount}
          </p>
        </div>
      </div>

      {tab === 'videos' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleVideoSubmit}
            className="lg:col-span-5 bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-4 h-fit"
          >
            <div className="flex items-center gap-2">
              <Upload className="w-4 h-4 text-teal-700 dark:text-teal-400" />
              <h3 className="font-display text-base font-semibold text-[#0B192C] dark:text-white">
                Submit Lecture Video
              </h3>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Lecture Title</label>
              <input
                type="text"
                value={vidTitle}
                onChange={(e) => setVidTitle(e.target.value)}
                required
                minLength={3}
                maxLength={SCHEMA_LIMITS.titleMax}
                placeholder="e.g., Dynamic Programming Memoization Walkthrough"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Course</label>
              <select
                value={vidCourseId}
                onChange={(e) => setVidCourseId(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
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

            {/* Source Mode Switcher */}
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1.5">
                Video Source
              </label>
              <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 dark:bg-slate-800/90 rounded-lg mb-3">
                <button
                  type="button"
                  onClick={() => setSourceMode('file')}
                  className={`inline-flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                    sourceMode === 'file' ? 'bg-white dark:bg-[#0F1B2D] text-[#0B192C] dark:text-white shadow-xs' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Film className="w-3.5 h-3.5" />
                  Upload Video File
                </button>
                <button
                  type="button"
                  onClick={() => setSourceMode('url')}
                  className={`inline-flex items-center justify-center gap-1.5 py-1.5 text-xs font-medium rounded-md cursor-pointer ${
                    sourceMode === 'url' ? 'bg-white dark:bg-[#0F1B2D] text-[#0B192C] dark:text-white shadow-xs' : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  <Link2 className="w-3.5 h-3.5" />
                  YouTube / Stream URL
                </button>
              </div>

              {sourceMode === 'file' ? (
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
                          ? 'Uploading video...'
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
              ) : (
                <div className="flex items-center gap-2">
                  <input
                    type="url"
                    value={vidUrl}
                    onChange={(e) => {
                      setVidUrl(e.target.value);
                      setUploadedVidName('');
                      setUploadedVidSize(0);
                    }}
                    required={sourceMode === 'url'}
                    maxLength={SCHEMA_LIMITS.urlMax}
                    placeholder="https://www.youtube.com/watch?v=..."
                    className="flex-1 px-3 py-2 text-sm bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                  />
                  <button
                    type="button"
                    disabled={fetchingMeta || !vidUrl.trim()}
                    onClick={handleFetchVideoMeta}
                    className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium text-teal-700 dark:text-teal-400 bg-teal-50 dark:bg-teal-950/50 hover:bg-teal-100 dark:hover:bg-teal-900/60 disabled:opacity-50 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {fetchingMeta ? 'Loading...' : 'Fetch Info'}
                  </button>
                </div>
              )}

              {vidUrl && (getEmbedUrl(vidUrl) || isDirectVideoFile(vidUrl)) && (
                <div className="mt-3 rounded-lg overflow-hidden bg-slate-950 aspect-video border border-slate-200 dark:border-slate-800">
                  {getEmbedUrl(vidUrl) ? (
                    <iframe
                      src={getEmbedUrl(vidUrl) || ''}
                      title="Lecture video preview"
                      className="w-full h-full"
                      allowFullScreen
                    />
                  ) : (
                    <video src={vidUrl} controls className="w-full h-full" />
                  )}
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Duration</label>
                <input
                  type="text"
                  value={vidDuration}
                  onChange={(e) => setVidDuration(e.target.value)}
                  maxLength={24}
                  placeholder="32 min"
                  className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                  Cover Preset
                </label>
                <select
                  value={vidThumb}
                  onChange={(e) => setVidThumb(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  <option value={ASSETS.lectureAlgorithms}>Seminar Chalkboard</option>
                  <option value={ASSETS.lectureCircuits}>Engineering Lab</option>
                  <option value={ASSETS.heroLibrary}>Library Study Desk</option>
                </select>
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
                placeholder="Topics covered and prerequisite readings..."
                className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <button
              type="submit"
              disabled={submittingVideo || uploadingVideoFile}
              className="w-full px-4 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg cursor-pointer"
            >
              {submittingVideo ? 'Submitting...' : 'Submit Lecture'}
            </button>
          </form>

          {/* My Uploads List */}
          <div className="lg:col-span-7 bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden h-fit">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center gap-2">
              <Video className="w-4 h-4 text-slate-500 dark:text-slate-400" />
              <h3 className="font-display text-base font-semibold text-[#0B192C] dark:text-white">
                My Submitted Lectures
              </h3>
            </div>
            {myVideos.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                You haven&apos;t submitted any lecture videos yet.
              </p>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {myVideos.map((v) => (
                  <div key={v.id} className="p-5 space-y-2">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <p className="text-sm font-semibold text-[#0B192C] dark:text-white">{v.title}</p>
                        <p className="text-xs text-slate-500 dark:text-slate-400">
                          {v.branch ? `${v.degreeCategory || 'B.Tech / B.E'} · ${v.branch} · ` : ''}
                          {v.courseName} · {v.durationLabel || 'Video'} ·{' '}
                          {formatTimestamp(v.createdAt)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {renderStatusLabel(v.status)}
                        <button
                          type="button"
                          onClick={() => handleDeleteVideo(v.id)}
                          className="p-1 text-slate-400 hover:text-red-700 rounded cursor-pointer"
                          title="Delete lecture video"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{v.description}</p>
                    {v.reviewNote && (
                      <p className="text-xs text-slate-700 dark:text-slate-200 bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 rounded-lg px-3 py-2">
                        <span className="font-semibold">Admin Note: </span>
                        {v.reviewNote}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'quizzes' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleQuizSubmit}
            className="lg:col-span-7 bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl p-6 space-y-6 h-fit"
          >
            <div className="flex items-center gap-2">
              <HelpCircle className="w-4 h-4 text-teal-700 dark:text-teal-400" />
              <h3 className="font-display text-base font-semibold text-[#0B192C] dark:text-white">
                Author New Course Quiz
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Quiz Title</label>
                <input
                  type="text"
                  value={qzTitle}
                  onChange={(e) => setQzTitle(e.target.value)}
                  required
                  minLength={3}
                  maxLength={SCHEMA_LIMITS.titleMax}
                  placeholder="e.g., Week 4 Normalization Check"
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Course</label>
                <select
                  value={qzCourseId}
                  onChange={(e) => setQzCourseId(e.target.value)}
                  required
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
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
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Difficulty</label>
                <select
                  value={qzDifficulty}
                  onChange={(e) => setQzDifficulty(e.target.value as QuizDifficulty)}
                  className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                >
                  <option value="beginner">Beginner</option>
                  <option value="intermediate">Intermediate</option>
                  <option value="advanced">Advanced</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">
                  Token Reward (1–50)
                </label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={qzReward}
                  onChange={(e) => setQzReward(Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm font-mono bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-200 mb-1">Description</label>
              <textarea
                value={qzDesc}
                onChange={(e) => setQzDesc(e.target.value)}
                required
                rows={2}
                maxLength={SCHEMA_LIMITS.quizDescMax}
                placeholder="What students will practice in this quiz..."
                className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div className="space-y-5 pt-4 border-t border-slate-200 dark:border-slate-800">
              <div className="flex items-center justify-between">
                <p className="text-sm font-semibold text-[#0B192C] dark:text-white">
                  Questions ({questions.length} / {SCHEMA_LIMITS.maxQuizQuestions})
                </p>
                {questions.length < SCHEMA_LIMITS.maxQuizQuestions && (
                  <button
                    type="button"
                    onClick={() =>
                      setQuestions((prev) => [
                        ...prev,
                        { ...EMPTY_QUESTION, options: ['', '', '', ''] },
                      ])
                    }
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-teal-700 dark:text-teal-400 hover:text-teal-800 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Question
                  </button>
                )}
              </div>

              {questions.map((q, qIdx) => (
                <div
                  key={qIdx}
                  className="p-4 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-semibold text-slate-600 dark:text-slate-300">
                      Question {qIdx + 1}
                    </span>
                    {questions.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setQuestions((prev) => prev.filter((_, i) => i !== qIdx))
                        }
                        className="text-xs text-red-700 dark:text-red-400 hover:underline inline-flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Remove
                      </button>
                    )}
                  </div>

                  <input
                    type="text"
                    value={q.prompt}
                    onChange={(e) => updateQuestion(qIdx, { prompt: e.target.value })}
                    required
                    placeholder="Question prompt..."
                    className="w-full px-3 py-2 text-sm bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white"
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {q.options.map((opt, optIdx) => (
                      <div key={optIdx} className="flex items-center gap-2">
                        <input
                          type="radio"
                          name={`correct-${qIdx}`}
                          checked={q.correctIndex === optIdx}
                          onChange={() => updateQuestion(qIdx, { correctIndex: optIdx })}
                          aria-label={`Mark option ${optIdx + 1} correct`}
                        />
                        <input
                          type="text"
                          value={opt}
                          onChange={(e) => updateOption(qIdx, optIdx, e.target.value)}
                          required
                          placeholder={`Option ${String.fromCharCode(65 + optIdx)}`}
                          className="flex-1 px-3 py-1.5 text-sm bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-[#0B192C] dark:text-white"
                        />
                      </div>
                    ))}
                  </div>

                  <input
                    type="text"
                    value={q.explanation}
                    onChange={(e) => updateQuestion(qIdx, { explanation: e.target.value })}
                    placeholder="Answer explanation shown after submission (optional)"
                    className="w-full px-3 py-1.5 text-xs bg-white dark:bg-[#0F1B2D] border border-slate-300 dark:border-slate-700 rounded-lg text-slate-700 dark:text-slate-200"
                  />
                </div>
              ))}
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={creatingQuiz}
                className="px-5 py-2.5 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 disabled:opacity-50 rounded-lg cursor-pointer"
              >
                {creatingQuiz ? 'Publishing...' : 'Publish Course Quiz'}
              </button>
            </div>
          </form>

          {/* Authored Quizzes Manager */}
          <div className="lg:col-span-5 bg-white dark:bg-[#0F1B2D] border border-slate-200 dark:border-slate-800 rounded-xl overflow-hidden h-fit">
            <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800">
              <h3 className="font-display text-base font-semibold text-[#0B192C] dark:text-white">
                Published Quizzes ({authoredQuizzes.length})
              </h3>
            </div>
            {authoredQuizzes.length === 0 ? (
              <p className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
                No quizzes authored yet. Create your first course quiz on the left.
              </p>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {authoredQuizzes.map((qz) => (
                  <div key={qz.id} className="p-5 flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-[#0B192C] dark:text-white">{qz.title}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {qz.courseName} · <span className="capitalize">{qz.difficulty}</span> ·{' '}
                        <span className="font-mono">{qz.questions.length} Qs</span> ·{' '}
                        <span className="font-mono">+{qz.tokenReward} tokens</span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteQuiz(qz.id)}
                      className="p-1.5 text-slate-400 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-950/50 rounded-lg shrink-0 cursor-pointer"
                      title="Delete quiz"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
