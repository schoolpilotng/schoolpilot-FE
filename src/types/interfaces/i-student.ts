// src/types/interfaces/i-student.ts

export interface StudentPayload {
    Student: {
        FirstName: string;
        LastName: string;
        DateOfBirth: string;
        Gender: number;
        Nationality: number;
        Address: any;
        Phone: any;
        StudentLocation: string;
        ClassRoomId: string;
        SeniorClassStream: number | null;   // ← renamed from StreamType
        ReligiousSubject: number;
        LanguageSubject: number;
    };
    PhotoAssetId?: string | null;
}

export interface Student {
    id: string;
    firstName: string;
    lastName: string;
    gender: string;
    status: string;
    studentUniqueId: string;
    class: string;
    rawGender: number;
    rawStatus: number;
    schoolName: string;
}

// Backend GetStudentById.Result structure
export interface StudentDetail {
    id: string;
    schoolId: string;
    schoolName: string;
    firstName: string;
    lastName: string;
    gender: string;          // enum description from BE
    status: string;          // enum description from BE
    createdOn?: string;
    modifiedOn?: string;
    classRoomId: string;
    className: string;
    dateOfBirth?: string;

    /** Stream for senior-secondary students only. */
    seniorClassStream?: number | null;      // ← add
    seniorClassStreamName?: string | null;  // ← add (display name from BE)
}

// Backend UpdateStudent.Command structure
export interface UpdateStudentPayload {
    Id: string;
    SchoolId: string;
    FirstName: string;
    LastName: string;
    Gender: number;
    Status: number;
    ClassRoomId: string;
    SeniorClassStream: number | null;       // ← renamed from StreamType
    Email?: string;
    PhoneNumber?: string;
    DateOfBirth?: string;
    Address?: {
        AddressLine1: string;
        State: string;
        Country: string;
        Lga?: string;
    };
    EmergencyContactName?: string;
    EmergencyContactPhone?: string;
    Notes?: string;
    GuardianId?: string | null;
    GuardianRelationship?: number | null;
    PhotoAssetId?: string | null;
}