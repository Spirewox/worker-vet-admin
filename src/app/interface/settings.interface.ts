export interface Skill{
    _id : string
    skill_name : string
    is_active : boolean
}

export interface Department{
    _id : string
    department_name : string
    is_active : boolean
    /** Spec 3: resolved assessment settings and whether the bank has enough active questions. */
    question_count? : number
    pass_mark? : number
    max_attempts? : number
    cooldown_hours? : number
    assessment_ready? : boolean
}