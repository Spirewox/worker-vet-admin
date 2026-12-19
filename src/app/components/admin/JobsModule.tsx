import { Copy, Edit2, Plus, Trash2, Users } from "lucide-react";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Switch } from "../ui/switch";
import { Label } from "../ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../ui/select";
import { Textarea } from "../ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";
import { useEffect, useState } from "react"
import { useJobs } from "../../hooks/useJobs";
import { JobApplicantsPanel as ApplicantsPanel } from "./hiring/JobApplicantsPanel";
import { useAuth } from "../../context/AuthContext";
import { useAdminPermissions } from "../../lib/adminLevel";
import type { Department } from "../../interface/settings.interface";
import { useDepartments } from "../../hooks/useSettings";
import { JobRequirementsFields } from "./hiring/JobRequirementsFields";
import type { IJob } from "../../interface/job.interface";
import { Skeleton } from "../ui/skeleton";
import { axiosDelete, axiosPatch, axiosPost } from "../../lib/api";
import { toast } from "react-toastify";
import { PageControls } from "./hiring/PageControls";
import { useSearchParams } from "react-router-dom";

const getDepartmentId = (department?: string | Department) => {
    if (!department) return '';
    return typeof department === 'string' ? department : department._id;
};

const JobsModule = () => {
    const frontendJobsBaseUrl = "https://worker-vet.fudfarmerintelligence.com/jobs";
    const { user } = useAuth()
    // Viewers browse jobs and applicants read-only; recruiters and owners can change them.
    const { canManageHiring: canEdit } = useAdminPermissions()
    const [searchParams, setSearchParams] = useSearchParams();
    const editingJobId = searchParams.get('edit');
    const [page, setPage] = useState(1)
    const limit = 20
    const { data: departmentsData } = useDepartments()
    const [isEditing, setIsEditing] = useState(false);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [currentJob, setCurrentJob] = useState<Partial<IJob>>({});
    const [selectedApplicantsJob, setSelectedApplicantsJob] = useState<IJob | null>(null);
    const { data: jobsData, isLoading: jobsLoading, refetch: refetchJobs } = useJobs(!!user && user.role == "admin", { page, limit, job: editingJobId || undefined })
    const totalPages = jobsData?.meta?.totalPages || 1;

    useEffect(() => {
        if (!canEdit || !editingJobId || (isEditing && currentJob._id === editingJobId)) return;

        const jobToEdit = jobsData?.data?.find(job => job._id === editingJobId);
        if (!jobToEdit) return;

        setCurrentJob({
            ...jobToEdit,
            department: getDepartmentId(jobToEdit.department),
        });
        setIsEditing(true);
    }, [canEdit, currentJob._id, editingJobId, isEditing, jobsData?.data])

    const setEditJobId = (jobId?: string, options?: { replace?: boolean }) => {
        const nextParams = new URLSearchParams(searchParams);

        if (jobId) {
            nextParams.set('edit', jobId);
        } else {
            nextParams.delete('edit');
        }

        setSearchParams(nextParams, { replace: options?.replace });
    };

    const openJobEditor = (job: IJob) => {
        if (job._id) setEditJobId(job._id);
        setCurrentJob({
            ...job,
            department: getDepartmentId(job.department),
        });
        setIsEditing(true);
    };

    const closeJobEditor = () => {
        setEditJobId(undefined, { replace: true });
        setIsEditing(false);
        setCurrentJob({});
    };

    const rangeRegex = /^\d*\s?-?\s?\d*$/;

    const handleSubmit = async (e: React.FormEvent) => {
        setIsSubmitting(true)
        try {
            e.preventDefault();
            // Spec 3: send skill ids only, and drop incomplete skill rows.
            currentJob.required_skills = (currentJob.required_skills ?? [])
                .map(r => ({ skill: typeof r.skill === 'string' ? r.skill : r.skill?._id, min_pct: r.min_pct }))
                .filter(r => !!r.skill) as IJob['required_skills'];
            if (currentJob.min_score === undefined) currentJob.min_score = null;
            if (currentJob._id) {
                await axiosPatch(`jobs/${currentJob._id}`, { ...currentJob, salary_range: currentJob.salary_range ? formatNairaRange(currentJob.salary_range) : '' }, true)
                toast.success("Job edited successfully")
            } else {
                await axiosPost("jobs", { ...currentJob, salary_range: currentJob.salary_range ? formatNairaRange(currentJob.salary_range) : '' }, true)
                toast.success("Job posted successfully")
            }
            refetchJobs()
            closeJobEditor();
        } catch (error) {
            console.log(error)
            if (error instanceof Error)
                toast.error(error.message)

            toast.error("Failed to save job posting")
        } finally {
            setIsSubmitting(false)
        }

    };

    const handleDelete = async (id: string) => {
        try {
            if (!confirm('Are you sure you want to delete this job posting?')) return;
            await axiosDelete(`jobs/${id}`, true)
            toast.success("Job deleted successfully")
            refetchJobs()
        } catch (error) {
            if (error instanceof Error) toast.error(error.message)
            toast.error("Failed to delete job")
        }

    };

    const formatNairaRange = (range: string) => {
        if (!rangeRegex.test(range)) return;
        const [min, max] = range.split("-").map(v => Number(v.trim()));

        const format = (n: number) =>
            `₦${(n / 1000).toFixed(0)}k`;

        return `${format(min)} - ${format(max)}`;
    };

    const normalizeSalaryInput = (value: string): string => {
        // Split by hyphen
        const parts = value?.split("-").map(part => part.trim());

        const convert = (v: string) => {
            // Remove currency symbols
            v = v.replace(/[₦$,]/g, "").toLowerCase();

            let multiplier = 1;

            if (v.endsWith("k")) {
                multiplier = 1000;
                v = v.slice(0, -1);
            } else if (v.endsWith("m")) {
                multiplier = 1000000;
                v = v.slice(0, -1);
            }

            const num = parseFloat(v);

            if (isNaN(num)) return "";

            return Math.round(num * multiplier).toString();
        };

        // Convert each side
        const normalizedParts = parts?.map(convert)?.filter(Boolean);

        return normalizedParts?.join(" - ");
    };

    const handleToggleActive = async (job: IJob) => {
        try {
            await axiosPatch(`jobs/${job._id}`, { is_active: !job.is_active }, true);
            toast.success(`Job ${job.job_title} is now ${!job.is_active ? 'ACTIVE' : 'INACTIVE'}`);
            refetchJobs();
        } catch (error) {
            console.log(error);
            if (error instanceof Error) toast.error(error.message);
            toast.error('Failed to update job status');
        }
    };

    const handleCopyFrontendUrl = async (job: IJob) => {
        if (!job._id) {
            toast.error("Unable to copy URL for this job");
            return;
        }

        const jobUrl = `${frontendJobsBaseUrl}/${job._id}`;

        try {
            await navigator.clipboard.writeText(jobUrl);
            toast.success("Frontend job URL copied");
        } catch (error) {
            console.log(error);
            toast.error("Failed to copy frontend job URL");
        }
    };

    return (
        <div className="space-y-6">
            <div className="flex flex-wrap justify-between items-center gap-3 border-b border-slate-200 pb-6">
                <div>
                    <h2 className="text-2xl font-bold tracking-tight text-slate-900">Job Board Management</h2>
                    <p className="text-slate-500 mt-1">{canEdit ? 'Create and manage job listings.' : 'Job listings and their applicants (read-only).'}</p>
                </div>
                {canEdit && <Button onClick={() => { setEditJobId(undefined, { replace: true }); setCurrentJob({}); setIsEditing(true); }}>
                    <Plus className="w-4 h-4 mr-2" /> Post New Job
                </Button>}
            </div>

            {isEditing && canEdit ? (
                <Card className="max-w-3xl mx-auto">
                    <CardHeader>
                        <CardTitle>{currentJob._id ? 'Edit Job' : 'Post New Job'}</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label>Job Title</Label>
                                    <Input
                                        value={currentJob.job_title || ''}
                                        onChange={e => setCurrentJob({ ...currentJob, job_title: e.target.value })}
                                        required
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label>Department</Label>
                                    <Select
                                        value={getDepartmentId(currentJob.department)}
                                        onValueChange={val => setCurrentJob({ ...currentJob, department: val })}
                                        required
                                    >
                                        <SelectTrigger>
                                            <SelectValue placeholder="Select Department..." />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {departmentsData?.map(d => {
                                                // Spec 3 guardrail: not enough active questions to assess candidates.
                                                const notReady = d.assessment_ready === false;
                                                const keep = getDepartmentId(currentJob.department) === d._id && !!currentJob._id;
                                                return (
                                                    <SelectItem key={d._id} value={d._id} disabled={notReady && !keep}>
                                                        {d.department_name}{notReady ? ' (needs questions)' : ''}
                                                    </SelectItem>
                                                );
                                            })}
                                        </SelectContent>
                                    </Select>
                                    {departmentsData?.find(d => d._id === getDepartmentId(currentJob.department))?.assessment_ready === false && (
                                        <p className="text-xs text-amber-700" role="alert">
                                            This department doesn't have enough active questions for an assessment, so candidates can't be certified for it. Add questions first.
                                        </p>
                                    )}
                                </div>
                            </div>

                            <div className="space-y-2">
                                <Label>Description</Label>
                                <Textarea
                                    value={currentJob.job_description || ''}
                                    onChange={e => setCurrentJob({ ...currentJob, job_description: e.target.value })}
                                    required
                                    className="min-h-25"
                                />
                            </div>

                            <div className="space-y-2">
                                <Label>Requirements</Label>
                                <Textarea
                                    value={currentJob.requirements || ''}
                                    onChange={e => setCurrentJob({ ...currentJob, requirements: e.target.value })}
                                    className="min-h-25"
                                    placeholder="- Requirement 1&#10;- Requirement 2"
                                />
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label>Location</Label>
                                    <Input
                                        value={currentJob.location || ''}
                                        onChange={e => setCurrentJob({ ...currentJob, location: e.target.value })}
                                        placeholder="e.g. Remote, New York"
                                        required
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label>Salary Range</Label>
                                    <Input
                                        value={(currentJob.salary_range && !rangeRegex.test(currentJob.salary_range)) ? normalizeSalaryInput(currentJob.salary_range) : currentJob.salary_range || ''}
                                        onChange={(e) => {
                                            const value = e.target.value;

                                            // Allow only numeric range format while typing
                                            if (!rangeRegex.test(value)) return;

                                            setCurrentJob({
                                                ...currentJob,
                                                salary_range: value
                                            });
                                        }}
                                        placeholder="e.g. $80k - $100k"
                                    />
                                </div>
                            </div>

                            <JobRequirementsFields
                                minScore={currentJob.min_score}
                                requiredSkills={currentJob.required_skills}
                                passMark={departmentsData?.find(d => d._id === getDepartmentId(currentJob.department))?.pass_mark}
                                onChange={next => setCurrentJob({ ...currentJob, ...next })}
                            />

                            <div className="flex justify-end gap-2 pt-4">
                                <Button type="button" variant="outline" onClick={closeJobEditor} disabled={isSubmitting}>Cancel</Button>
                                <Button type="submit" disabled={isSubmitting}>Save Job Posting</Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>
            ) : (
                <div className="grid gap-4">
                    {
                        jobsLoading ? <JobCardSkeleton /> :
                            jobsData?.data?.map(job => (
                                <div
                                    key={job._id}
                                    role="button"
                                    tabIndex={0}
                                    aria-label={`View applicants for ${job.job_title}`}
                                    onClick={() => setSelectedApplicantsJob(job as IJob)}
                                    onKeyDown={e => { if (e.target === e.currentTarget && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); setSelectedApplicantsJob(job as IJob) } }}
                                    className="bg-white p-4 sm:p-6 rounded-xl border border-slate-200 shadow-sm flex flex-col md:flex-row justify-between items-start group hover:border-blue-300 hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 transition-all gap-4 cursor-pointer">
                                    <div className="min-w-0">
                                        <div className="flex items-center gap-3 mb-1">
                                            <h3 className="font-bold text-lg text-slate-900">{job.job_title}</h3>
                                            <Badge variant={job.is_active ? 'success' : 'secondary'} className="text-[10px]">
                                                {job.is_active ? 'ACTIVE' : 'INACTIVE'}
                                            </Badge>
                                        </div>
                                        <p className="text-sm text-slate-500 mb-3">{(job?.department as Department)?.department_name} • {job.location}</p>
                                        <p className="text-sm text-slate-600 line-clamp-2 max-w-2xl whitespace-pre-line">{job.job_description}</p>
                                        <div className="mt-3 flex items-center gap-2 text-xs text-slate-500">
                                            <Users className="w-3.5 h-3.5" />
                                            <span>{job.application_count || 0} applicant{job.application_count === 1 ? '' : 's'}</span>
                                        </div>
                                    </div>
                                    {/* Always visible on touch/narrow screens; reveal on hover from md up. */}
                                    <div onClick={e => e.stopPropagation()} onKeyDown={e => e.stopPropagation()} className="flex items-center gap-3 md:opacity-0 md:group-hover:opacity-100 md:focus-within:opacity-100 transition-opacity flex-wrap md:justify-end md:shrink-0 cursor-default">
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => setSelectedApplicantsJob(job as IJob)}
                                        >
                                            <Users className="w-4 h-4 mr-2" /> Applicants
                                        </Button>
                                        {canEdit && <Switch
                                            checked={!!job.is_active}
                                            onCheckedChange={() => handleToggleActive(job as IJob)}
                                            aria-label={`Toggle active for ${job.job_title}`}
                                        />}
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            onClick={() => handleCopyFrontendUrl(job as IJob)}
                                            aria-label={`Copy frontend URL for ${job.job_title}`}
                                        >
                                            <Copy className="w-4 h-4" />
                                        </Button>
                                        {canEdit && <Button variant="outline" size="sm" onClick={() => openJobEditor(job as IJob)} aria-label={`Edit ${job.job_title}`}>
                                            <Edit2 className="w-4 h-4" />
                                        </Button>}
                                        {canEdit && <Button variant="destructive" size="sm" onClick={() => handleDelete(job._id!)} aria-label={`Delete ${job.job_title}`}>
                                            <Trash2 className="w-4 h-4" />
                                        </Button>}
                                    </div>
                                </div>
                            ))}
                    {jobsData?.data?.length === 0 && (
                        <div className="text-center py-12 bg-white rounded-xl border border-dashed border-slate-200">
                            <p className="text-slate-500">No jobs posted yet.</p>
                        </div>
                    )}

                    {/* Pagination */}
                    {(jobsData?.meta?.total ?? 0) > 0 && (
                        <div className="mt-2">
                            <PageControls
                                page={page}
                                totalPages={totalPages}
                                total={jobsData?.meta?.total ?? 0}
                                limit={limit}
                                onPage={setPage}
                                noun="jobs"
                            />
                        </div>
                    )}

                </div>
            )}

            {selectedApplicantsJob?._id && (
                <ApplicantsPanel job={selectedApplicantsJob} onClose={() => setSelectedApplicantsJob(null)} />
            )}
        </div>
    );
};

export default JobsModule


function JobCardSkeleton() {
    return (
        <div className="bg-white p-6 rounded-xl border border-slate-200 shadow-sm flex justify-between items-start">
            <div className="w-full">
                <div className="flex items-center gap-3 mb-2">
                    <Skeleton className="h-5 w-48" />
                    <Skeleton className="h-4 w-14 rounded-full" />
                </div>

                <Skeleton className="h-4 w-64 mb-3" />
                <Skeleton className="h-4 w-full max-w-2xl mb-1" />
                <Skeleton className="h-4 w-5/6 max-w-2xl" />
            </div>

            <div className="flex gap-2">
                <Skeleton className="h-8 w-8 rounded-md" />
                <Skeleton className="h-8 w-8 rounded-md" />
            </div>
        </div>
    );
}
