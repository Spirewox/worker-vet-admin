import { Tabs } from "../brand/Tabs";
import { useConfirm } from "../brand/Confirm";
import {useState, useEffect} from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "../ui/card";
import { Input } from "../ui/input";
import { Button } from "../ui/button";
import { Trash2, Eye, EyeOff, Wallet } from "../brand/icons";
import { PageHead } from "../brand/PageHead";
import AdminsModule from "./AdminsModule";
import AuditModule from "./AuditModule";
import { useDepartments, useSkills } from "../../hooks/useSettings";
import { usePricing } from "../../hooks/usePricing";
import { useAssessmentConfig } from "../../hooks/useAssessmentConfig";
import { AiSettingsCard } from "./AiSettingsCard";
import { isOn } from "../../lib/features";
import type { Department, Skill } from "../../interface/settings.interface";
import { toast } from "react-toastify";
import { axiosDelete, axiosPatch, axiosPost } from "../../lib/api";
import { useAuth } from "../../context/AuthContext";
import { useAdminPermissions } from "../../lib/adminLevel";
import { AssessmentSettingsCard } from "./AssessmentSettings";
import { CURRENCY_SYMBOL } from "../../lib/format";

const SettingsModule = () => {
    const [tab, setTab] = useState<'general' | 'admins' | 'audit'>('general')
    const {data : departments,refetch : refetchDepartments, isLoading : departmentsLoading} = useDepartments()
    const {data : skills,refetch : refetchskills, isLoading : skillsLoading} = useSkills()
    const {data : pricing, refetch : refetchPricing} = usePricing()
    const { logout } = useAuth();
    const { canManageAdmins, canManageQuestionBank: canEdit } = useAdminPermissions();

    // Pricing config
    const [pricingForm, setPricingForm] = useState({ training_price: 0, certificate_price: 0 });
    const [isSubmittingPricing, setIsSubmittingPricing] = useState(false);
    useEffect(() => {
        if (pricing) setPricingForm({
            training_price: pricing.training_price ?? 0,
            certificate_price: pricing.certificate_price ?? 0,
        });
    }, [pricing]);

    const handleSavePricing = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            setIsSubmittingPricing(true);
            await axiosPatch('settings/pricing', pricingForm, true);
            toast.success("Prices saved.");
            refetchPricing();
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "The prices were not saved. Try again.");
        } finally {
            setIsSubmittingPricing(false);
        }
    };

    // How long a certificate lasts
    const {data : assessmentConfig, refetch : refetchAssessmentConfig} = useAssessmentConfig()
    const [validity, setValidity] = useState("365");
    const [isSubmittingConfig, setIsSubmittingConfig] = useState(false);
    useEffect(() => { if (assessmentConfig) setValidity(String(assessmentConfig.validity_days ?? 365)); }, [assessmentConfig]);

    const handleSaveConfig = async (e: React.FormEvent) => {
        e.preventDefault();
        try {
            setIsSubmittingConfig(true);
            await axiosPatch('settings/assessment-config', { validity_days: Number(validity) }, true);
            toast.success("Certificate dates saved.");
            refetchAssessmentConfig();
        } catch (error) {
            toast.error(error instanceof Error ? error.message : "The change was not saved. Try again.");
        } finally {
            setIsSubmittingConfig(false);
        }
    };
    const [newDept, setNewDept] = useState('');
    const [newSkill, setNewSkill] = useState('');
    const [isSubmittingSkill, setIsSubmittingSkill] = useState(false)
    const [isSubmittingDept, setIsSubmittingDept] = useState(false)

    // Change password state
    const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '' });
    const [isSubmittingPassword, setIsSubmittingPassword] = useState(false);
    const [showPasswords, setShowPasswords] = useState({ current: false, newPwd: false, confirm: false });

    const handleAddSkill = async(e: React.FormEvent) => {
        try {
            e.preventDefault();
            setIsSubmittingSkill(true)
            await axiosPost('skills',{skill_name : newSkill},true)
            toast.success("Trait added.")
            setNewSkill("")
            refetchskills()
        } catch (error) {
            if(error instanceof Error)
            toast.error(error.message)

            else toast.error("The trait was not added. Try again.")
        }finally{
            setIsSubmittingSkill(false)
        }
        
    };

    const confirm = useConfirm();
    const handleDeleteSkill = async(skill: Skill) => {
        if (!(await confirm({ title: "Delete this trait?", body: `${skill.skill_name} can no longer be chosen for a question or a course.`, yes: "Delete the trait" }))) return;
        try {
            setIsSubmittingSkill(true)
            await axiosDelete(`skills/${skill._id}`,true)
            toast.success("Trait deleted.")
            refetchskills()
        } catch (error) {
            if(error instanceof Error)
            toast.error(error.message)
            else toast.error("The trait was not deleted. Try again.")
        }finally{
            setIsSubmittingSkill(false)
        }
        
        
    };

    const handleAddDept = async(e: React.FormEvent) => {
        try {
            e.preventDefault();
            setIsSubmittingDept(true)
            await axiosPost('departments',{department_name : newDept},true)
            toast.success("Department added.")
            refetchDepartments()
            setNewDept("")
        } catch (error) {
            if(error instanceof Error)
            toast.error(error.message)
            else toast.error("The department was not added. Try again.")
        }finally{
            setIsSubmittingDept(false)
        }
        
        
    };

    const handleDeleteDept = async(dept: Department) => {
        if (!(await confirm({ title: "Delete this department?", body: `${dept.department_name} may still be named by jobs that are posted. Check those first.`, yes: "Delete the department" }))) return;
        try {
            setIsSubmittingDept(true)
            await axiosDelete(`departments/${dept._id}`,true)
            toast.success("Department deleted.")
            refetchDepartments()
        } catch (error) {
            if(error instanceof Error)
            toast.error(error.message)
            else toast.error("The department was not deleted. Try again.")
        }finally{
            setIsSubmittingDept(false)
        }
        
    };

    const handleChangePassword = async (e: React.FormEvent) => {
        e.preventDefault();
        if (passwordForm.newPassword !== passwordForm.confirmPassword) {
            toast.error("The two new passwords are different. Type them again.");
            return;
        }
        if (passwordForm.newPassword.length < 8) {
            toast.error("Use at least 8 characters for the new password.");
            return;
        }
        try {
            setIsSubmittingPassword(true);
            await axiosPost('auth/reset-password', {
                currentPassword: passwordForm.currentPassword,
                newPassword: passwordForm.newPassword,
            }, true);
            toast.success("Password changed. Sign in with the new one.");
            setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
            await logout();
        } catch (error) {
            if (error instanceof Error) toast.error(error.message);
            else toast.error("The password was not changed. Try again.");
        } finally {
            setIsSubmittingPassword(false);
        }
    };

    return (
        <div className="space-y-6">
            <PageHead icon="company" label="Admin" title="Settings.">{canEdit ? `Departments, traits, test rules${isOn("payments") ? ", admins and prices" : " and admins"}.` : `Only owners can change departments, traits${isOn("payments") ? ", test rules and prices" : " and test rules"}.`}</PageHead>

            <Tabs label="Settings" value={tab} onChange={setTab} tabs={[
                { value: 'general', label: 'General', icon: 'settings' },
                ...(canManageAdmins ? [{ value: 'admins' as const, label: 'Admins', icon: 'profile' }] : []),
                ...(isOn('auditLog') && canManageAdmins ? [{ value: 'audit' as const, label: 'Audit log', icon: 'tracking' }] : []),
            ]} />

            {tab === 'admins' && canManageAdmins ? <AdminsModule /> : tab === 'audit' && isOn('auditLog') && canManageAdmins ? <AuditModule /> : (
            <div className="space-y-8">
            <Card>
                <CardHeader>
                    <CardTitle>Departments.</CardTitle>
                    <CardDescription>Each has its own test, and each job belongs to one.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                    {canEdit && <form onSubmit={handleAddDept} className="flex gap-2">
                        <Input 
                            placeholder="New department name" 
                            value={newDept} 
                            onChange={e => setNewDept(e.target.value)}
                            className="max-w-md"
                        />
                        <Button type="submit" disabled={!newDept || isSubmittingDept}>{isSubmittingDept ? "Adding" : "Add department"}</Button>
                    </form>}

                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                        {
                            departmentsLoading ? <GridSkeleton/> : departments?.length === 0 ? 
                            (
                                <EmptyState text="No departments yet. Add your first department." />
                            ) :
                        departments?.map(dept => (
                            <div key={dept._id} className="flex items-center justify-between p-3 bg-background rounded-lg border border-border">
                                <span className="font-medium text-foreground-secondary">{dept.department_name}</span>
                                {canEdit && <button type="button" title="Delete" aria-label={`Delete ${dept.department_name}`} onClick={() => handleDeleteDept(dept)} className="flex size-11 -my-3 -mr-3 items-center justify-center text-muted-foreground hover:text-destructive transition-colors"><Trash2 className="w-4 h-4" /></button>}
                            </div>
                        ))}
                    </div>
                </CardContent>
            </Card>

            <Card>
                <CardHeader>
                <CardTitle>Traits.</CardTitle>
                <CardDescription>
                    The traits candidates are tested on.
                </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                {canEdit && <form onSubmit={handleAddSkill} className="flex gap-2">
                    <Input
                    placeholder="New trait"
                    value={newSkill}
                    onChange={e => setNewSkill(e.target.value)}
                    className="max-w-md"
                    />
                    <Button type="submit" disabled={!newSkill || isSubmittingSkill}>
                    {isSubmittingSkill ? "Adding" : "Add trait"}
                    </Button>
                </form>}

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {
                    skillsLoading ? <GridSkeleton/> : skills?.length === 0 ? 
                    (
                        <EmptyState text="No traits yet. Add the first one." />
                    ) :
                    skills?.map(skill => (
                    <div
                        key={skill._id}
                        className="flex items-center justify-between p-3 bg-background rounded-lg border border-border"
                    >
                        <span className="font-medium text-foreground-secondary">{skill.skill_name}</span>
                        {canEdit && <button type="button" title="Delete" aria-label={`Delete ${skill.skill_name}`} onClick={() => handleDeleteSkill(skill)} className="flex size-11 -my-3 -mr-3 items-center justify-center text-muted-foreground hover:text-destructive transition-colors"><Trash2 className="w-4 h-4" /></button>}
                    </div>
                    ))}
                </div>
                </CardContent>
            </Card>

            <AssessmentSettingsCard canEdit={canEdit} />

            {canEdit && <>
            {isOn("payments") && <Card>
                <CardHeader>
                    <CardTitle className="flex items-center gap-2"><Wallet className="w-5 h-5 text-muted-foreground" /> Pricing.</CardTitle>
                    <CardDescription>Set the fees (in {CURRENCY_SYMBOL}) candidates pay for training and certificates.</CardDescription>
                </CardHeader>
                <CardContent>
                    <form onSubmit={handleSavePricing} className="space-y-4">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div>
                                <label className="text-sm font-medium text-foreground-secondary">Training course ({CURRENCY_SYMBOL})</label>
                                <Input type="number" min="0" value={pricingForm.training_price}
                                    onChange={e => setPricingForm(p => ({ ...p, training_price: Number(e.target.value) }))} className="mt-1" />
                            </div>
                            <div>
                                <label className="text-sm font-medium text-foreground-secondary">Certificate ({CURRENCY_SYMBOL})</label>
                                <Input type="number" min="0" value={pricingForm.certificate_price}
                                    onChange={e => setPricingForm(p => ({ ...p, certificate_price: Number(e.target.value) }))} className="mt-1" />
                            </div>
                        </div>
                        <Button type="submit" disabled={isSubmittingPricing}>{isSubmittingPricing ? "Saving..." : "Save prices"}</Button>
                    </form>
                </CardContent>
            </Card>}

            {isOn("assessmentConfig") && <Card>
                <CardHeader>
                    <CardTitle>Certificates.</CardTitle>
                    <CardDescription>How long a certificate stands after the test is passed.</CardDescription>
                </CardHeader>
                <CardContent>
                    <form onSubmit={handleSaveConfig} className="flex flex-wrap items-end gap-3">
                        <div>
                            <label htmlFor="cert-days" className="text-sm font-medium text-foreground-secondary">Days it is valid</label>
                            <Input id="cert-days" type="number" min="1" required value={validity} onChange={e => setValidity(e.target.value)} className="mt-1 w-40" />
                        </div>
                        <Button type="submit" variant="outline" disabled={isSubmittingConfig}>{isSubmittingConfig ? "Saving" : "Save the days"}</Button>
                    </form>
                </CardContent>
            </Card>}

            {/* Spec 7 S5: owners pick the AI service; keys stay on the server. */}
            {(isOn("aiAnalysis") || isOn("aiCourseDraft") || isOn("aiQuestionDrafts")) && <AiSettingsCard />}
            </>}

            <Card>
                <CardHeader>
                    <CardTitle>Change password.</CardTitle>
                    <CardDescription>Update your account password. You will be logged out after a successful change.</CardDescription>
                </CardHeader>
                <CardContent>
                    <form onSubmit={handleChangePassword} className="space-y-4 max-w-md">
                        <div className="relative">
                            <Input
                                type={showPasswords.current ? "text" : "password"}
                                placeholder="Current password"
                                value={passwordForm.currentPassword}
                                onChange={e => setPasswordForm(prev => ({ ...prev, currentPassword: e.target.value }))}
                                required
                            />
                            <button
                                type="button"
                                onClick={() => setShowPasswords(prev => ({ ...prev, current: !prev.current }))}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground-secondary"
                            >
                                {showPasswords.current ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            </button>
                        </div>
                        <div className="relative">
                            <Input
                                type={showPasswords.newPwd ? "text" : "password"}
                                placeholder="New password (min. 8 characters)"
                                value={passwordForm.newPassword}
                                onChange={e => setPasswordForm(prev => ({ ...prev, newPassword: e.target.value }))}
                                required
                            />
                            <button
                                type="button"
                                onClick={() => setShowPasswords(prev => ({ ...prev, newPwd: !prev.newPwd }))}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground-secondary"
                            >
                                {showPasswords.newPwd ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            </button>
                        </div>
                        <div className="relative">
                            <Input
                                type={showPasswords.confirm ? "text" : "password"}
                                placeholder="Confirm new password"
                                value={passwordForm.confirmPassword}
                                onChange={e => setPasswordForm(prev => ({ ...prev, confirmPassword: e.target.value }))}
                                required
                            />
                            <button
                                type="button"
                                onClick={() => setShowPasswords(prev => ({ ...prev, confirm: !prev.confirm }))}
                                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground-secondary"
                            >
                                {showPasswords.confirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            </button>
                        </div>
                        <Button
                            type="submit"
                            disabled={!passwordForm.currentPassword || !passwordForm.newPassword || !passwordForm.confirmPassword || isSubmittingPassword}
                        >
                            {isSubmittingPassword ? "Updating..." : "Change password"}
                        </Button>
                    </form>
                </CardContent>
            </Card>
            </div>
            )}
        </div>
    );
};

export default SettingsModule

export const EmptyState = ({ text }: { text: string }) => (
  <div className="flex items-center justify-center h-24 text-sm text-muted-foreground border border-dashed rounded-lg">
    {text}
  </div>
);

const GridSkeleton = () => (
  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3" role="status" aria-label="Loading">
    {Array.from({ length: 6 }).map((_, i) => <span key={i} className="wv-bone h-12 rounded-control" />)}
  </div>
);
