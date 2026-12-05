/**
 * Sentralisert tilgangskontroll for HMS Nova 2.0
 * 
 * Dette definerer hva hver rolle kan gjøre i systemet
 */

import { Role } from "@prisma/client";
import { membershipRoles } from "@/lib/extra-roles";

export interface RolePermissions {
  // Dashboard & Navigasjon
  canAccessDashboard: boolean;
  canViewAnalytics: boolean;
  
  // Dokumenter
  canReadDocuments: boolean;
  canCreateDocuments: boolean;
  canApproveDocuments: boolean;
  canDeleteDocuments: boolean;
  
  // Avvik & Hendelser
  canReadIncidents: boolean;      // Lese ALLE avvik (behandlere)
  canReadOwnIncidents: boolean;   // Lese egne innsendte avvik (alle som kan rapportere)
  canCreateIncidents: boolean;
  canInvestigateIncidents: boolean;
  canCloseIncidents: boolean;
  
  // RUH – Rapport om uønsket hendelse
  canReadRuh: boolean;            // Lese ALLE RUH-rapporter (behandlere)
  canReadOwnRuh: boolean;         // Lese egne innsendte RUH (alle som kan rapportere)
  canCreateRuh: boolean;
  canHandleRuh: boolean;

  // SJA – Sikker Jobb Analyse
  canReadSja: boolean;            // Lese ALLE SJA-analyser (behandlere)
  canReadOwnSja: boolean;         // Lese egne opprettede SJA (alle som kan opprette)
  canCreateSja: boolean;
  canApproveSja: boolean;

  // MoC / endringsledelse (ISO 45001:2018 8.1.3)
  canReadMoc: boolean;
  canReadOwnMoc: boolean;
  canCreateMoc: boolean;
  canApproveMoc: boolean;
  
  // Risikovurderinger
  canReadRisks: boolean;
  canCreateRisks: boolean;
  canApproveRisks: boolean;
  canDeleteRisks: boolean;
  
  // Tiltak/Actions
  canReadActions: boolean;
  canCreateActions: boolean;
  canUpdateActions: boolean;
  canDeleteActions: boolean;
  
  // Skjemaer
  canReadForms: boolean;
  canFillForms: boolean;
  canCreateForms: boolean;
  canManageForms: boolean;
  canReadAllFormSubmissions: boolean;  // Lese ALLE innsendinger (behandlere)
  canReadOwnFormSubmissions: boolean;  // Lese egne skjemainnsendinger

  // Sjekklister (IK-HMS § 5 nr. 6–7)
  canReadChecklists: boolean;
  canFillChecklists: boolean;
  canManageChecklists: boolean;

  // Rutiner
  canReadRoutines: boolean;
  canCreateRoutines: boolean;
  canManageRoutines: boolean;
  
  // Stoffkartotek
  canReadChemicals: boolean;
  canCreateChemicals: boolean;
  canUpdateChemicals: boolean;
  canDeleteChemicals: boolean;
  
  // Opplæring
  canReadOwnTraining: boolean;
  canReadAllTraining: boolean;
  canCreateTraining: boolean;
  canAssignTraining: boolean;
  canEvaluateTraining: boolean;
  
  // Revisjoner/Audits
  canReadAudits: boolean;
  canCreateAudits: boolean;
  canConductAudits: boolean;
  canCloseAudits: boolean;
  
  // Inspeksjoner/Vernerunde
  canReadInspections: boolean;
  canCreateInspections: boolean;
  canConductInspections: boolean;
  canCloseInspections: boolean;
  canDeleteInspections: boolean;

  // Miljøstyring (ISO 14001)
  canReadEnvironment: boolean;
  canCreateEnvironment: boolean;
  canUpdateEnvironment: boolean;
  canRecordEnvironmentalMeasurements: boolean;

  // Mål & KPIer
  canReadGoals: boolean;
  canCreateGoals: boolean;
  canUpdateGoals: boolean;
  canMeasureGoals: boolean;
  
  // Kundetilbakemelding
  canReadOwnFeedback: boolean;
  canReadAllFeedback: boolean;
  canCreateFeedback: boolean;
  canManageFeedback: boolean;
  
  // Ledelsens gjennomgang (Management Review)
  canReadManagementReviews: boolean;
  canCreateManagementReviews: boolean;
  canApproveManagementReviews: boolean;
  
  // AMU/VO Møter
  canReadMeetings: boolean;
  canCreateMeetings: boolean;
  canOrganizeMeetings: boolean;
  canViewAllMeetings: boolean;
  
  // Varsling (Whistleblowing) — AML kap. 2 A, GDPR art. 5 og 9
  canSubmitWhistleblowing: boolean;
  canViewWhistleblowing: boolean; // Innboks: at sak finnes (status/dato)
  canViewWhistleblowingContent: boolean; // Fulltekst, identitet, vedlegg
  canHandleWhistleblowing: boolean; // Behandle saken
  
  // Brukeradministrasjon (tenant)
  canReadUsers: boolean;
  canInviteUsers: boolean;
  canManageUsers: boolean;
  canDeleteUsers: boolean;
  
  // Innstillinger (tenant)
  canReadSettings: boolean;
  canUpdateSettings: boolean;
  
  // Rapporter & Eksport
  canExportReports: boolean;
  canViewAllReports: boolean;

  // Timeregistrering (prosjekter, timer, kjøring)
    canAccessTimeRegistration: boolean;
  canCreateFieldProject: boolean;
  canInvoiceProject: boolean;
  canApproveTimesheet: boolean;

  // Juridisk register – lover og forskrifter per bransje (alle roller)
  canReadLegalRegister: boolean;

  // Eksponeringsregister – ansatte eksponert for helseskadelige stoffer
  canReadExposureRegister: boolean;
  canManageExposureRegister: boolean;

  // Bygg/anlegg-compliance – SHA, forhåndsmelding, oversiktsliste
  canReadConstructionCompliance: boolean;
  canManageConstructionCompliance: boolean;

  // Digital HMS Tavle – bygg og anlegg
  canViewHmsTavle: boolean;     // Se tavle og innhold
  canManageHmsTavle: boolean;   // Opprette, redigere, konfigurere tavler
  canReviewSubmissions: boolean; // Behandle UE-innsendinger

  // Medarbeidersamtale (AML § 4-2, § 4-3)
  canReadOwnEmployeeReviews: boolean;  // Se egne samtaler (ansatt)
  canReadAllEmployeeReviews: boolean;  // Se alle samtaler i tenant (admin/HMS)
  canCreateEmployeeReviews: boolean;   // Opprette nye samtaler (leder/admin/HMS)
  canConductEmployeeReviews: boolean;  // Fylle ut referat og gjennomføre (leder/admin/HMS)
  canDeleteEmployeeReviews: boolean;   // Slette samtaler (kun admin)

  // Fravær (AML § 5-1, Ferieloven, GDPR art. 9)
  canReadOwnAbsence: boolean;          // Se eget fravær (alle ansatte)
  canReadAllAbsence: boolean;          // Se alt fravær i tenant (admin/HMS/leder/BHT)
  canCreateAbsence: boolean;           // Registrere fravær (alle for eget, leder for andre)
  canApproveAbsence: boolean;          // Godkjenne/avvise fravær (admin/HMS/leder)
  canExportAbsenceStats: boolean;      // Eksportere fraværsstatistikk (AML § 5-1 (4))

  // Onboarding/Offboarding (AML § 14-5/14-6, § 3-5, GDPR art. 17)
  canReadOwnBoarding: boolean;           // Se egne onboarding-oppgaver (alle ansatte)
  canReadAllBoarding: boolean;           // Se alle onboarding/offboarding-prosesser
  canCreateBoarding: boolean;            // Opprette onboarding/offboarding
  canManageBoardingTemplates: boolean;   // Administrere maler

  // Personalarkiv (GDPR art. 5/6/15/17, AML § 14-5)
  canReadOwnPersonnelFile: boolean;
  canReadAllPersonnelFiles: boolean;
  canReadDepartmentPersonnelFiles: boolean;
  canUploadPersonnelFile: boolean;
  canDeletePersonnelFile: boolean;
  canManageDepartments: boolean;
  canReadDepartments: boolean;
  canReadHrNotes: boolean;
  canImportHrDirectory: boolean;
}

/**
 * Definer tilganger for hver rolle
 */
const rolePermissionMatrix = {
  // ADMIN - Full tilgang til alt
  ADMIN: {
    canAccessDashboard: true,

    canViewAnalytics: true,
    canReadDocuments: true,
    canCreateDocuments: true,
    canApproveDocuments: true,
    canDeleteDocuments: true,
    canReadIncidents: true,
    canReadOwnIncidents: true,
    canCreateIncidents: true,
    canInvestigateIncidents: true,
    canCloseIncidents: true,
    canReadRuh: true,
    canReadOwnRuh: true,
    canCreateRuh: true,
    canHandleRuh: true,
    canReadSja: true,
    canReadOwnSja: true,
    canCreateSja: true,
    canApproveSja: true,
    canReadMoc: true,
    canReadOwnMoc: true,
    canCreateMoc: true,
    canApproveMoc: true,
    canReadRisks: true,
    canCreateRisks: true,
    canApproveRisks: true,
    canDeleteRisks: true,
    canReadActions: true,
    canCreateActions: true,
    canUpdateActions: true,
    canDeleteActions: true,
    canReadForms: true,
    canFillForms: true,
    canCreateForms: true,
    canManageForms: true,
    canReadAllFormSubmissions: true,
    canReadOwnFormSubmissions: true,
    canReadChecklists: true,
    canFillChecklists: true,
    canManageChecklists: true,
    canReadRoutines: true,
    canCreateRoutines: true,
    canManageRoutines: true,
    canReadChemicals: true,
    canCreateChemicals: true,
    canUpdateChemicals: true,
    canDeleteChemicals: true,
    canReadOwnTraining: true,
    canReadAllTraining: true,
    canCreateTraining: true,
    canAssignTraining: true,
    canEvaluateTraining: true,
    canReadAudits: true,
    canCreateAudits: true,
    canConductAudits: true,
    canCloseAudits: true,
    canReadInspections: true,
    canCreateInspections: true,
    canConductInspections: true,
    canCloseInspections: true,
    canDeleteInspections: true,
    canReadGoals: true,
    canCreateGoals: true,
    canUpdateGoals: true,
    canMeasureGoals: true,
    canReadOwnFeedback: true,
    canReadAllFeedback: true,
    canCreateFeedback: true,
    canManageFeedback: true,
    canReadEnvironment: true,
    canCreateEnvironment: true,
    canUpdateEnvironment: true,
    canRecordEnvironmentalMeasurements: true,
    canReadManagementReviews: true,
    canCreateManagementReviews: true,
    canApproveManagementReviews: true,
    canReadMeetings: true,
    canCreateMeetings: true,
    canOrganizeMeetings: true,
    canViewAllMeetings: true,
    canSubmitWhistleblowing: true,
    canViewWhistleblowing: false,
    canViewWhistleblowingContent: false,
    canHandleWhistleblowing: false,
    canReadUsers: true,
    canInviteUsers: true,
    canManageUsers: true,
    canDeleteUsers: true,
    canReadSettings: true,
    canUpdateSettings: true,
    canExportReports: true,
    canViewAllReports: true,
    canAccessTimeRegistration: true,
    canCreateFieldProject: true,
    canInvoiceProject: true,
    canApproveTimesheet: true,
    canReadLegalRegister: true,
    canReadExposureRegister: true,
    canManageExposureRegister: true,
    canReadConstructionCompliance: true,
    canManageConstructionCompliance: true,
    canViewHmsTavle: true,
    canManageHmsTavle: true,
    canReviewSubmissions: true,
    canReadOwnEmployeeReviews: true,
    canReadAllEmployeeReviews: true,
    canCreateEmployeeReviews: true,
    canConductEmployeeReviews: true,
    canDeleteEmployeeReviews: true,
    canReadOwnAbsence: true,
    canReadAllAbsence: true,
    canCreateAbsence: true,
    canApproveAbsence: true,
    canExportAbsenceStats: true,
    canReadOwnBoarding: true,
    canReadAllBoarding: true,
    canCreateBoarding: true,
    canManageBoardingTemplates: true,
    canReadOwnPersonnelFile: true,
    canReadAllPersonnelFiles: true,
    canReadDepartmentPersonnelFiles: true,
    canUploadPersonnelFile: true,
    canDeletePersonnelFile: true,
    canManageDepartments: true,
    canReadDepartments: true,
    canReadHrNotes: true,
    canImportHrDirectory: true,
  },

  // HMS - HMS-ansvarlig, nesten full tilgang
  HMS: {
    canAccessDashboard: true,
    canViewAnalytics: true,
    canReadDocuments: true,
    canCreateDocuments: true,
    canApproveDocuments: true,
    canDeleteDocuments: false, // Kan ikke slette
    canReadIncidents: true,
    canReadOwnIncidents: true,
    canCreateIncidents: true,
    canInvestigateIncidents: true,
    canCloseIncidents: true,
    canReadRuh: true,
    canReadOwnRuh: true,
    canCreateRuh: true,
    canHandleRuh: true,
    canReadSja: true,
    canReadOwnSja: true,
    canCreateSja: true,
    canApproveSja: true,
    canReadMoc: true,
    canReadOwnMoc: true,
    canCreateMoc: true,
    canApproveMoc: true,
    canReadRisks: true,
    canCreateRisks: true,
    canApproveRisks: true,
    canDeleteRisks: false,
    canReadActions: true,
    canCreateActions: true,
    canUpdateActions: true,
    canDeleteActions: false,
    canReadForms: true,
    canFillForms: true,
    canCreateForms: true,
    canManageForms: true,
    canReadAllFormSubmissions: true,
    canReadOwnFormSubmissions: true,
    canReadChecklists: true,
    canFillChecklists: true,
    canManageChecklists: true,
    canReadRoutines: true,
    canCreateRoutines: true,
    canManageRoutines: true,
    canReadChemicals: true,
    canCreateChemicals: true,
    canUpdateChemicals: true,
    canDeleteChemicals: false,
    canReadOwnTraining: true,
    canReadAllTraining: true,
    canCreateTraining: true,
    canAssignTraining: true,
    canEvaluateTraining: true,
    canReadAudits: true,
    canCreateAudits: true,
    canConductAudits: true,
    canCloseAudits: true,
    canReadInspections: true,
    canCreateInspections: true,
    canConductInspections: true,
    canCloseInspections: true,
    canDeleteInspections: false,
    canReadGoals: true,
    canCreateGoals: true,
    canUpdateGoals: true,
    canMeasureGoals: true,
    canReadOwnFeedback: true,
    canReadAllFeedback: true,
    canCreateFeedback: true,
    canManageFeedback: true,
    canReadEnvironment: true,
    canCreateEnvironment: true,
    canUpdateEnvironment: true,
    canRecordEnvironmentalMeasurements: true,
    canReadManagementReviews: true,
    canCreateManagementReviews: true,
    canApproveManagementReviews: false, // Kun Admin
    canReadMeetings: true,
    canCreateMeetings: true,
    canOrganizeMeetings: true,
    canViewAllMeetings: true,
    canSubmitWhistleblowing: true,
    canViewWhistleblowing: false,
    canViewWhistleblowingContent: false,
    canHandleWhistleblowing: false,
    canReadUsers: true,
    canInviteUsers: true,
    canManageUsers: true,
    canDeleteUsers: false,
    canReadSettings: true,
    canUpdateSettings: false,
    canExportReports: true,
    canViewAllReports: true,
    canAccessTimeRegistration: true,
    canCreateFieldProject: true,
    canInvoiceProject: true,
    canApproveTimesheet: true,
    canReadLegalRegister: true,
    canReadExposureRegister: true,
    canManageExposureRegister: true,
    canReadConstructionCompliance: true,
    canManageConstructionCompliance: true,
    canViewHmsTavle: true,
    canManageHmsTavle: true,
    canReviewSubmissions: true,
    // HMS-ansvarlig kan se egne samtaler og de de leder, men ikke alle andre ansatters.
    // Admin kan gi HMS full tilgang via adgangskontroll (moduleVisibilityConfig).
    canReadOwnEmployeeReviews: true,
    canReadAllEmployeeReviews: false,
    canCreateEmployeeReviews: true,
    canConductEmployeeReviews: true,
    canDeleteEmployeeReviews: false,
    canReadOwnAbsence: true,
    canReadAllAbsence: true,
    canCreateAbsence: true,
    canApproveAbsence: true,
    canExportAbsenceStats: true,
    canReadOwnBoarding: true,
    canReadAllBoarding: true,
    canCreateBoarding: true,
    canManageBoardingTemplates: true,
    canReadOwnPersonnelFile: true,
    canReadAllPersonnelFiles: false,
    canReadDepartmentPersonnelFiles: false,
    canUploadPersonnelFile: false,
    canDeletePersonnelFile: false,
    canManageDepartments: false,
    canReadDepartments: true,
    canReadHrNotes: false,
    canImportHrDirectory: false,
  },

  // LEDER - Leder, kan administrere i sin avdeling
  LEDER: {
    canAccessDashboard: true,
    canViewAnalytics: true,
    canReadDocuments: true,
    canCreateDocuments: true,
    canApproveDocuments: false,
    canDeleteDocuments: false,
    canReadIncidents: true,
    canReadOwnIncidents: true,
    canCreateIncidents: true,
    canInvestigateIncidents: true,
    canCloseIncidents: true,
    canReadRuh: true,
    canReadOwnRuh: true,
    canCreateRuh: true,
    canHandleRuh: true,
    canReadSja: true,
    canReadOwnSja: true,
    canCreateSja: true,
    canApproveSja: true,
    canReadMoc: true,
    canReadOwnMoc: true,
    canCreateMoc: true,
    canApproveMoc: true,
    canReadRisks: true,
    canCreateRisks: true,
    canApproveRisks: false,
    canDeleteRisks: true,
    canReadActions: true,
    canCreateActions: true,
    canUpdateActions: true,
    canDeleteActions: false,
    canReadForms: true,
    canFillForms: true,
    canCreateForms: false,
    canManageForms: false,
    canReadAllFormSubmissions: true,
    canReadOwnFormSubmissions: true,
    canReadChecklists: true,
    canFillChecklists: true,
    canManageChecklists: true,
    canReadRoutines: true,
    canCreateRoutines: true,
    canManageRoutines: true,
    canReadChemicals: true,
    canCreateChemicals: true,
    canUpdateChemicals: true,
    canDeleteChemicals: false,
    canReadOwnTraining: true,
    canReadAllTraining: true,
    canCreateTraining: false,
    canAssignTraining: true,
    canEvaluateTraining: false,
    canReadAudits: true,
    canCreateAudits: false,
    canConductAudits: false,
    canCloseAudits: false,
    canReadInspections: true,
    canCreateInspections: true,
    canConductInspections: true,
    canCloseInspections: false,
    canDeleteInspections: false,
    canReadGoals: true,
    canCreateGoals: true,
    canUpdateGoals: true,
    canMeasureGoals: true,
    canReadOwnFeedback: true,
    canReadAllFeedback: true,
    canCreateFeedback: true,
    canManageFeedback: true,
    canReadEnvironment: true,
    canCreateEnvironment: true,
    canUpdateEnvironment: true,
    canRecordEnvironmentalMeasurements: true,
    canReadManagementReviews: true,
    canCreateManagementReviews: false,
    canApproveManagementReviews: false,
    canReadMeetings: true,
    canCreateMeetings: true,
    canOrganizeMeetings: true,
    canViewAllMeetings: false, // Kun egne møter
    canSubmitWhistleblowing: true,
    canViewWhistleblowing: false,
    canViewWhistleblowingContent: false,
    canHandleWhistleblowing: false,
    canReadUsers: true,
    canInviteUsers: false,
    canManageUsers: false,
    canDeleteUsers: false,
    canReadSettings: true,
    canUpdateSettings: false,
    canExportReports: true,
    canViewAllReports: true,
    canAccessTimeRegistration: true,
    canCreateFieldProject: true,
    canInvoiceProject: true,
    canApproveTimesheet: true,
    canReadLegalRegister: true,
    canReadExposureRegister: true,
    canManageExposureRegister: true,
    canReadConstructionCompliance: true,
    canManageConstructionCompliance: true,
    canViewHmsTavle: true,
    canManageHmsTavle: true,
    canReviewSubmissions: true,
    canReadOwnEmployeeReviews: true,
    canReadAllEmployeeReviews: false, // Kun egne
    canCreateEmployeeReviews: true,   // Leder kan opprette
    canConductEmployeeReviews: true,  // Leder gjennomfører
    canDeleteEmployeeReviews: false,
    canReadOwnAbsence: true,
    canReadAllAbsence: true,     // Ser sine ansatte (filtreres via managerId)
    canCreateAbsence: true,
    canApproveAbsence: true,
    canExportAbsenceStats: false,
    canReadOwnBoarding: true,
    canReadAllBoarding: true,
    canCreateBoarding: true,
    canManageBoardingTemplates: false,
    canReadOwnPersonnelFile: true,
    canReadAllPersonnelFiles: false,
    canReadDepartmentPersonnelFiles: true,
    canUploadPersonnelFile: true,
    canDeletePersonnelFile: false,
    canManageDepartments: false,
    canReadDepartments: true,
    canReadHrNotes: false,
    canImportHrDirectory: false,
  },

  // HR - kun personal og organisasjon (GDPR art. 5/6). Ingen HMS-kjerne.
  HR: {
    canAccessDashboard: true,
    canViewAnalytics: false,
    canReadDocuments: true,
    canCreateDocuments: false,
    canApproveDocuments: false,
    canDeleteDocuments: false,
    canReadIncidents: false,
    canReadOwnIncidents: true,
    canCreateIncidents: true,
    canInvestigateIncidents: false,
    canCloseIncidents: false,
    canReadRuh: false,
    canReadOwnRuh: true,
    canCreateRuh: true,
    canHandleRuh: false,
    canReadSja: false,
    canReadOwnSja: true,
    canCreateSja: true,
    canApproveSja: false,
    canReadMoc: true,
    canReadOwnMoc: true,
    canCreateMoc: true,
    canApproveMoc: false,
    canReadRisks: false,
    canCreateRisks: false,
    canApproveRisks: false,
    canDeleteRisks: false,
    canReadActions: false,
    canCreateActions: false,
    canUpdateActions: false,
    canDeleteActions: false,
    canReadForms: true,
    canFillForms: true,
    canCreateForms: false,
    canManageForms: false,
    canReadAllFormSubmissions: false,
    canReadOwnFormSubmissions: true,
    canReadChecklists: true,
    canFillChecklists: true,
    canManageChecklists: false,
    canReadRoutines: true,
    canCreateRoutines: false,
    canManageRoutines: false,
    canReadChemicals: false,
    canCreateChemicals: false,
    canUpdateChemicals: false,
    canDeleteChemicals: false,
    canReadOwnTraining: true,
    canReadAllTraining: true,
    canCreateTraining: true,
    canAssignTraining: true,
    canEvaluateTraining: false,
    canReadAudits: false,
    canCreateAudits: false,
    canConductAudits: false,
    canCloseAudits: false,
    canReadInspections: false,
    canCreateInspections: false,
    canConductInspections: false,
    canCloseInspections: false,
    canDeleteInspections: false,
    canReadGoals: false,
    canCreateGoals: false,
    canUpdateGoals: false,
    canMeasureGoals: false,
    canReadOwnFeedback: true,
    canReadAllFeedback: false,
    canCreateFeedback: true,
    canManageFeedback: false,
    canReadEnvironment: false,
    canCreateEnvironment: false,
    canUpdateEnvironment: false,
    canRecordEnvironmentalMeasurements: false,
    canReadManagementReviews: false,
    canCreateManagementReviews: false,
    canApproveManagementReviews: false,
    canReadMeetings: false,
    canCreateMeetings: false,
    canOrganizeMeetings: false,
    canViewAllMeetings: false,
    canSubmitWhistleblowing: true,
    canViewWhistleblowing: false,
    canViewWhistleblowingContent: false,
    canHandleWhistleblowing: false,
    canReadUsers: true,
    canInviteUsers: true,
    canManageUsers: true,
    canDeleteUsers: false,
    canReadSettings: true,
    canUpdateSettings: false,
    canExportReports: true,
    canViewAllReports: true,
    canAccessTimeRegistration: true,
    canCreateFieldProject: false,
    canInvoiceProject: false,
    canApproveTimesheet: false,
    canReadLegalRegister: true,
    canReadExposureRegister: false,
    canManageExposureRegister: false,
    canReadConstructionCompliance: false,
    canManageConstructionCompliance: false,
    canViewHmsTavle: true,
    canManageHmsTavle: false,
    canReviewSubmissions: false,
    canReadOwnEmployeeReviews: true,
    canReadAllEmployeeReviews: true,
    canCreateEmployeeReviews: true,
    canConductEmployeeReviews: true,
    canDeleteEmployeeReviews: false,
    canReadOwnAbsence: true,
    canReadAllAbsence: true,
    canCreateAbsence: true,
    canApproveAbsence: true,
    canExportAbsenceStats: true,
    canReadOwnBoarding: true,
    canReadAllBoarding: true,
    canCreateBoarding: true,
    canManageBoardingTemplates: true,
    canReadOwnPersonnelFile: true,
    canReadAllPersonnelFiles: true,
    canReadDepartmentPersonnelFiles: true,
    canUploadPersonnelFile: true,
    canDeletePersonnelFile: true,
    canManageDepartments: true,
    canReadDepartments: true,
    canReadHrNotes: true,
    canImportHrDirectory: true,
  },

  // VERNEOMBUD - Verneombud, fokus på HMS (AML § 6-2: rett til informasjon om arbeidsmiljøet)
  VERNEOMBUD: {
    canAccessDashboard: true,
    canViewAnalytics: true,
    canReadDocuments: true,
    canCreateDocuments: false,
    canApproveDocuments: false,
    canDeleteDocuments: false,
    canReadIncidents: true,    // AML § 6-2: har rett til informasjon
    canReadOwnIncidents: true,
    canCreateIncidents: true,
    canInvestigateIncidents: false,
    canCloseIncidents: false,
    canReadRuh: true,
    canReadOwnRuh: true,
    canCreateRuh: true,
    canHandleRuh: false,
    canReadSja: true,
    canReadOwnSja: true,
    canCreateSja: true,
    canApproveSja: false,
    canReadMoc: true,
    canReadOwnMoc: true,
    canCreateMoc: true,
    canApproveMoc: false,
    canReadRisks: true,
    canCreateRisks: true,
    canApproveRisks: false,
    canDeleteRisks: false,
    canReadActions: true,
    canCreateActions: true,
    canUpdateActions: false,
    canDeleteActions: false,
    canReadForms: true,
    canFillForms: true,
    canCreateForms: false,
    canManageForms: false,
    canReadAllFormSubmissions: true,  // Verneombud ser alle innsendinger
    canReadOwnFormSubmissions: true,
    canReadChecklists: true,
    canFillChecklists: true,
    canManageChecklists: true,
    canReadRoutines: true,
    canCreateRoutines: false,
    canManageRoutines: false,
    canReadChemicals: true,
    canCreateChemicals: false,
    canUpdateChemicals: false,
    canDeleteChemicals: false,
    canReadOwnTraining: true,
    canReadAllTraining: false,
    canCreateTraining: false,
    canAssignTraining: false,
    canEvaluateTraining: false,
    canReadAudits: true,
    canCreateAudits: false,
    canConductAudits: false,
    canCloseAudits: false,
    canReadInspections: true,
    canCreateInspections: true,
    canConductInspections: true,
    canCloseInspections: false,
    canDeleteInspections: false,
    canReadGoals: true,
    canCreateGoals: false,
    canUpdateGoals: false,
    canMeasureGoals: false,
    canReadOwnFeedback: true,
    canReadAllFeedback: false,
    canCreateFeedback: true,
    canManageFeedback: false,
    canReadEnvironment: true,
    canCreateEnvironment: true,
    canUpdateEnvironment: false,
    canRecordEnvironmentalMeasurements: true,
    canReadManagementReviews: false,
    canCreateManagementReviews: false,
    canApproveManagementReviews: false,
    canReadMeetings: true,
    canCreateMeetings: false,
    canOrganizeMeetings: false,
    canViewAllMeetings: false,
    canSubmitWhistleblowing: true,
    canViewWhistleblowing: false,
    canViewWhistleblowingContent: false,
    canHandleWhistleblowing: false,
    canReadUsers: false,
    canInviteUsers: false,
    canManageUsers: false,
    canDeleteUsers: false,
    canReadSettings: false,
    canUpdateSettings: false,
    canExportReports: false,
    canViewAllReports: false,
    canAccessTimeRegistration: true,
    canCreateFieldProject: true,
    canInvoiceProject: false,
    canApproveTimesheet: false,
    canReadLegalRegister: true,
    canReadExposureRegister: true,
    canManageExposureRegister: false,
    canReadConstructionCompliance: true,
    canManageConstructionCompliance: true,
    canViewHmsTavle: true,
    canManageHmsTavle: false,
    canReviewSubmissions: false,
    canReadOwnEmployeeReviews: true,
    canReadAllEmployeeReviews: false,
    canCreateEmployeeReviews: false,
    canConductEmployeeReviews: false,
    canDeleteEmployeeReviews: false,
    canReadOwnAbsence: true,
    canReadAllAbsence: false,
    canCreateAbsence: true,      // Registrere eget fravær
    canApproveAbsence: false,
    canExportAbsenceStats: false,
    canReadOwnBoarding: true,
    canReadAllBoarding: false,
    canCreateBoarding: false,
    canManageBoardingTemplates: false,
    canReadOwnPersonnelFile: true,
    canReadAllPersonnelFiles: false,
    canReadDepartmentPersonnelFiles: false,
    canUploadPersonnelFile: false,
    canDeletePersonnelFile: false,
    canManageDepartments: false,
    canReadDepartments: false,
    canReadHrNotes: false,
    canImportHrDirectory: false,
  },

  // ANSATT - Ansatt, begrenset tilgang
  ANSATT: {
    canAccessDashboard: true,
    canViewAnalytics: false,
    canReadDocuments: true,
    canCreateDocuments: false,
    canApproveDocuments: false,
    canDeleteDocuments: false,
    canReadIncidents: false,        // Kan IKKE se andres avvik
    canReadOwnIncidents: true,      // Kan se egne innsendte avvik
    canCreateIncidents: true,       // Kan rapportere avvik og kundeklager
    canInvestigateIncidents: false,
    canCloseIncidents: false,
    canReadRuh: false,              // Kan IKKE se andres RUH-rapporter
    canReadOwnRuh: true,            // Kan se egne innsendte RUH-rapporter
    canCreateRuh: true,             // Alle ansatte kan sende RUH
    canHandleRuh: false,
    canReadSja: false,              // Kan IKKE se andres SJA-analyser
    canReadOwnSja: true,            // Kan se egne opprettede SJA
    canCreateSja: true,             // Alle ansatte kan opprette SJA
    canApproveSja: false,
    canReadMoc: false,
    canReadOwnMoc: true,
    canCreateMoc: true,
    canApproveMoc: false,
    canReadRisks: false,
    canCreateRisks: false,
    canApproveRisks: false,
    canDeleteRisks: false,
    canReadActions: false,          // Kun egne
    canCreateActions: false,
    canUpdateActions: false,
    canDeleteActions: false,
    canReadForms: true,
    canFillForms: true,
    canCreateForms: false,
    canManageForms: false,
    canReadAllFormSubmissions: false, // Kan IKKE se andres skjemainnsendinger
    canReadOwnFormSubmissions: true,  // Kan se egne innsendinger
    canReadChecklists: true,
    canFillChecklists: true,
    canManageChecklists: false,
    canReadRoutines: true,
    canCreateRoutines: false,
    canManageRoutines: false,
    canReadChemicals: true,
    canCreateChemicals: false,
    canUpdateChemicals: false,
    canDeleteChemicals: false,
    canReadOwnTraining: true,
    canReadAllTraining: false,
    canCreateTraining: true, // Kan registrere egen kompetanse (krever godkjenning)
    canAssignTraining: false,
    canEvaluateTraining: false,
    canReadAudits: false,
    canCreateAudits: false,
    canConductAudits: false,
    canCloseAudits: false,
    canReadInspections: false,
    canCreateInspections: false,
    canConductInspections: false,
    canCloseInspections: false,
    canDeleteInspections: false,
    canReadGoals: false,
    canCreateGoals: false,
    canUpdateGoals: false,
    canMeasureGoals: false,
    canReadOwnFeedback: true, // Kan se egen tilbakemelding
    canReadAllFeedback: false,
    canCreateFeedback: true, // Kan legge inn kundetilbakemelding/ros
    canManageFeedback: false,
    canReadEnvironment: false,
    canCreateEnvironment: false,
    canUpdateEnvironment: false,
    canRecordEnvironmentalMeasurements: false,
    canReadManagementReviews: false,
    canCreateManagementReviews: false,
    canApproveManagementReviews: false,
    canReadMeetings: false,
    canCreateMeetings: false,
    canOrganizeMeetings: false,
    canViewAllMeetings: false,
    canSubmitWhistleblowing: true, // Alle ansatte kan varsle
    canViewWhistleblowing: false,
    canViewWhistleblowingContent: false,
    canHandleWhistleblowing: false,
    canReadUsers: false,
    canInviteUsers: false,
    canManageUsers: false,
    canDeleteUsers: false,
    canReadSettings: false,
    canUpdateSettings: false,
    canExportReports: false,
    canViewAllReports: false,
    canAccessTimeRegistration: true,
    canCreateFieldProject: true,
    canInvoiceProject: false,
    canApproveTimesheet: false,
    canReadLegalRegister: true,
    canReadExposureRegister: false,
    canManageExposureRegister: false,
    canReadConstructionCompliance: true,
    canManageConstructionCompliance: false,
    canViewHmsTavle: true,
    canManageHmsTavle: false,
    canReviewSubmissions: false,
    canReadOwnEmployeeReviews: true,  // Ansatt kan se egne
    canReadAllEmployeeReviews: false,
    canCreateEmployeeReviews: false,
    canConductEmployeeReviews: false,
    canDeleteEmployeeReviews: false,
    canReadOwnAbsence: true,
    canReadAllAbsence: false,
    canCreateAbsence: true,      // Registrere eget fravær
    canApproveAbsence: false,
    canExportAbsenceStats: false,
    canReadOwnBoarding: true,
    canReadAllBoarding: false,
    canCreateBoarding: false,
    canManageBoardingTemplates: false,
    canReadOwnPersonnelFile: true,
    canReadAllPersonnelFiles: false,
    canReadDepartmentPersonnelFiles: false,
    canUploadPersonnelFile: false,
    canDeletePersonnelFile: false,
    canManageDepartments: false,
    canReadDepartments: false,
    canReadHrNotes: false,
    canImportHrDirectory: false,
  },

  // BHT - Bedriftshelsetjeneste, lesetilgang + rapportering
  BHT: {
    canAccessDashboard: true,
    canViewAnalytics: true,
    canReadDocuments: true,
    canCreateDocuments: false,
    canApproveDocuments: false,
    canDeleteDocuments: false,
    canReadIncidents: true,
    canReadOwnIncidents: true,
    canCreateIncidents: true,
    canInvestigateIncidents: false,
    canCloseIncidents: false,
    canReadRuh: true,
    canReadOwnRuh: true,
    canCreateRuh: true,
    canHandleRuh: false,
    canReadSja: true,
    canReadOwnSja: true,
    canCreateSja: true,
    canApproveSja: false,
    canReadMoc: true,
    canReadOwnMoc: true,
    canCreateMoc: true,
    canApproveMoc: false,
    canReadRisks: true,
    canCreateRisks: true,
    canApproveRisks: false,
    canDeleteRisks: false,
    canReadActions: true,
    canCreateActions: false,
    canUpdateActions: false,
    canDeleteActions: false,
    canReadForms: true,
    canFillForms: true,
    canCreateForms: false,
    canManageForms: false,
    canReadAllFormSubmissions: true,
    canReadOwnFormSubmissions: true,
    canReadChecklists: true,
    canFillChecklists: true,
    canManageChecklists: false,
    canReadRoutines: true,
    canCreateRoutines: false,
    canManageRoutines: false,
    canReadChemicals: true,
    canCreateChemicals: false,
    canUpdateChemicals: false,
    canDeleteChemicals: false,
    canReadOwnTraining: true,
    canReadAllTraining: true,
    canCreateTraining: false,
    canAssignTraining: false,
    canEvaluateTraining: false,
    canReadAudits: true,
    canCreateAudits: false,
    canConductAudits: false,
    canCloseAudits: false,
    canReadInspections: true,
    canCreateInspections: false,
    canConductInspections: false,
    canCloseInspections: false,
    canDeleteInspections: false,
    canReadGoals: true,
    canCreateGoals: false,
    canUpdateGoals: false,
    canMeasureGoals: false,
    canReadOwnFeedback: true,
    canReadAllFeedback: true,
    canCreateFeedback: true,
    canManageFeedback: false,
    canReadEnvironment: true,
    canCreateEnvironment: false,
    canUpdateEnvironment: false,
    canRecordEnvironmentalMeasurements: true,
    canReadManagementReviews: true,
    canCreateManagementReviews: false,
    canApproveManagementReviews: false,
    canReadMeetings: true,
    canCreateMeetings: false,
    canOrganizeMeetings: false,
    canViewAllMeetings: true,
    canSubmitWhistleblowing: true,
    canViewWhistleblowing: false,
    canViewWhistleblowingContent: false,
    canHandleWhistleblowing: false,
    canReadUsers: false,
    canInviteUsers: false,
    canManageUsers: false,
    canDeleteUsers: false,
    canReadSettings: false,
    canUpdateSettings: false,
    canExportReports: true,
    canViewAllReports: true,
    canAccessTimeRegistration: true,
    canCreateFieldProject: false,
    canInvoiceProject: false,
    canApproveTimesheet: false,
    canReadLegalRegister: true,
    canReadExposureRegister: true,
    canManageExposureRegister: false,
    canReadConstructionCompliance: true,
    canManageConstructionCompliance: false,
    canViewHmsTavle: true,
    canManageHmsTavle: false,
    canReviewSubmissions: false,
    canReadOwnEmployeeReviews: false,
    canReadAllEmployeeReviews: false,
    canCreateEmployeeReviews: false,
    canConductEmployeeReviews: false,
    canDeleteEmployeeReviews: false,
    canReadOwnAbsence: true,
    canReadAllAbsence: true,     // BHT har innsyn i fraværsstatistikk
    canCreateAbsence: true,
    canApproveAbsence: false,
    canExportAbsenceStats: true, // BHT trenger statistikk for AMO-møter
    canReadOwnBoarding: false,
    canReadAllBoarding: false,
    canCreateBoarding: false,
    canManageBoardingTemplates: false,
    canReadOwnPersonnelFile: true,
    canReadAllPersonnelFiles: false,
    canReadDepartmentPersonnelFiles: false,
    canUploadPersonnelFile: false,
    canDeletePersonnelFile: false,
    canManageDepartments: false,
    canReadDepartments: false,
    canReadHrNotes: false,
    canImportHrDirectory: false,
  },

  // REVISOR - Revisor, kun lesetilgang
  REVISOR: {
    canAccessDashboard: true,
    canViewAnalytics: true,
    canReadDocuments: true,
    canCreateDocuments: false,
    canApproveDocuments: false,
    canDeleteDocuments: false,
    canReadIncidents: true,
    canReadOwnIncidents: true,
    canCreateIncidents: false,
    canInvestigateIncidents: false,
    canCloseIncidents: false,
    canReadRuh: true,
    canReadOwnRuh: true,
    canCreateRuh: false,
    canHandleRuh: false,
    canReadSja: true,
    canReadOwnSja: true,
    canCreateSja: false,
    canApproveSja: false,
    canReadMoc: true,
    canReadOwnMoc: true,
    canCreateMoc: false,
    canApproveMoc: false,
    canReadRisks: true,
    canCreateRisks: false,
    canApproveRisks: false,
    canDeleteRisks: false,
    canReadActions: true,
    canCreateActions: false,
    canUpdateActions: false,
    canDeleteActions: false,
    canReadForms: true,
    canFillForms: false,
    canCreateForms: false,
    canManageForms: false,
    canReadAllFormSubmissions: true,
    canReadOwnFormSubmissions: true,
    canReadChecklists: true,
    canFillChecklists: false,
    canManageChecklists: false,
    canReadRoutines: true,
    canCreateRoutines: false,
    canManageRoutines: false,
    canReadChemicals: true,
    canCreateChemicals: false,
    canUpdateChemicals: false,
    canDeleteChemicals: false,
    canReadOwnTraining: true,
    canReadAllTraining: true,
    canCreateTraining: false,
    canAssignTraining: false,
    canEvaluateTraining: false,
    canReadAudits: true,
    canCreateAudits: false,
    canConductAudits: false,
    canCloseAudits: false,
    canReadInspections: true,
    canCreateInspections: false,
    canConductInspections: false,
    canCloseInspections: false,
    canDeleteInspections: false,
    canReadGoals: true,
    canCreateGoals: false,
    canUpdateGoals: false,
    canMeasureGoals: false,
    canReadOwnFeedback: true,
    canReadAllFeedback: true,
    canCreateFeedback: false,
    canManageFeedback: false,
    canReadEnvironment: true,
    canCreateEnvironment: false,
    canUpdateEnvironment: false,
    canRecordEnvironmentalMeasurements: false,
    canReadManagementReviews: true,
    canCreateManagementReviews: false,
    canApproveManagementReviews: false,
    canReadMeetings: true,
    canCreateMeetings: false,
    canOrganizeMeetings: false,
    canViewAllMeetings: true,
    canSubmitWhistleblowing: false,
    canViewWhistleblowing: false,
    canViewWhistleblowingContent: false,
    canHandleWhistleblowing: false,
    canReadUsers: true,
    canInviteUsers: false,
    canManageUsers: false,
    canDeleteUsers: false,
    canReadSettings: true,
    canUpdateSettings: false,
    canExportReports: true,
    canViewAllReports: true,
    canAccessTimeRegistration: true,
    canCreateFieldProject: false,
    canInvoiceProject: false,
    canApproveTimesheet: false,
    canReadLegalRegister: true,
    canReadExposureRegister: true,
    canManageExposureRegister: false,
    canReadConstructionCompliance: true,
    canManageConstructionCompliance: false,
    canViewHmsTavle: true,
    canManageHmsTavle: false,
    canReviewSubmissions: false,
    canReadOwnEmployeeReviews: false,
    canReadAllEmployeeReviews: true,  // Revisor kan lese alt
    canCreateEmployeeReviews: false,
    canConductEmployeeReviews: false,
    canDeleteEmployeeReviews: false,
    canReadOwnAbsence: true,
    canReadAllAbsence: true,     // Revisor har lesetilgang
    canCreateAbsence: true,
    canApproveAbsence: false,
    canExportAbsenceStats: true,
    canReadOwnBoarding: false,
    canReadAllBoarding: false,
    canCreateBoarding: false,
    canManageBoardingTemplates: false,
    canReadOwnPersonnelFile: true,
    canReadAllPersonnelFiles: false,
    canReadDepartmentPersonnelFiles: false,
    canUploadPersonnelFile: false,
    canDeletePersonnelFile: false,
    canManageDepartments: false,
    canReadDepartments: false,
    canReadHrNotes: false,
    canImportHrDirectory: false,
  },

  // VARSLINGSANSVARLIG — AML kap. 2 A, GDPR art. 5/9: eneste rolle med fullt saksinnhold
  VARSLINGSANSVARLIG: {
    canAccessDashboard: true,
    canViewAnalytics: false,
    canReadDocuments: false,
    canCreateDocuments: false,
    canApproveDocuments: false,
    canDeleteDocuments: false,
    canReadIncidents: false,
    canReadOwnIncidents: false,
    canCreateIncidents: false,
    canInvestigateIncidents: false,
    canCloseIncidents: false,
    canReadRuh: false,
    canReadOwnRuh: false,
    canCreateRuh: false,
    canHandleRuh: false,
    canReadSja: false,
    canReadOwnSja: false,
    canCreateSja: false,
    canApproveSja: false,
    canReadMoc: false,
    canReadOwnMoc: false,
    canCreateMoc: false,
    canApproveMoc: false,
    canReadRisks: false,
    canCreateRisks: false,
    canApproveRisks: false,
    canDeleteRisks: false,
    canReadActions: false,
    canCreateActions: false,
    canUpdateActions: false,
    canDeleteActions: false,
    canReadForms: false,
    canFillForms: false,
    canCreateForms: false,
    canManageForms: false,
    canReadAllFormSubmissions: false,
    canReadOwnFormSubmissions: false,
    canReadChecklists: false,
    canFillChecklists: false,
    canManageChecklists: false,
    canReadRoutines: false,
    canCreateRoutines: false,
    canManageRoutines: false,
    canReadChemicals: false,
    canCreateChemicals: false,
    canUpdateChemicals: false,
    canDeleteChemicals: false,
    canReadOwnTraining: false,
    canReadAllTraining: false,
    canCreateTraining: false,
    canAssignTraining: false,
    canEvaluateTraining: false,
    canReadAudits: false,
    canCreateAudits: false,
    canConductAudits: false,
    canCloseAudits: false,
    canReadInspections: false,
    canCreateInspections: false,
    canConductInspections: false,
    canCloseInspections: false,
    canDeleteInspections: false,
    canReadGoals: false,
    canCreateGoals: false,
    canUpdateGoals: false,
    canMeasureGoals: false,
    canReadOwnFeedback: false,
    canReadAllFeedback: false,
    canCreateFeedback: false,
    canManageFeedback: false,
    canReadEnvironment: false,
    canCreateEnvironment: false,
    canUpdateEnvironment: false,
    canRecordEnvironmentalMeasurements: false,
    canReadManagementReviews: false,
    canCreateManagementReviews: false,
    canApproveManagementReviews: false,
    canReadMeetings: false,
    canCreateMeetings: false,
    canOrganizeMeetings: false,
    canViewAllMeetings: false,
    canSubmitWhistleblowing: true,
    canViewWhistleblowing: true,
    canViewWhistleblowingContent: true,
    canHandleWhistleblowing: true,
    canReadUsers: false,
    canInviteUsers: false,
    canManageUsers: false,
    canDeleteUsers: false,
    canReadSettings: false,
    canUpdateSettings: false,
    canExportReports: false,
    canViewAllReports: false,
    canAccessTimeRegistration: true,
    canCreateFieldProject: false,
    canInvoiceProject: false,
    canApproveTimesheet: false,
    canReadLegalRegister: false,
    canReadExposureRegister: false,
    canManageExposureRegister: false,
    canReadConstructionCompliance: false,
    canManageConstructionCompliance: false,
    canViewHmsTavle: false,
    canManageHmsTavle: false,
    canReviewSubmissions: false,
    canReadOwnEmployeeReviews: false,
    canReadAllEmployeeReviews: false,
    canCreateEmployeeReviews: false,
    canConductEmployeeReviews: false,
    canDeleteEmployeeReviews: false,
    canReadOwnAbsence: true,
    canReadAllAbsence: false,
    canCreateAbsence: true,
    canApproveAbsence: false,
    canExportAbsenceStats: false,
    canReadOwnBoarding: false,
    canReadAllBoarding: false,
    canCreateBoarding: false,
    canManageBoardingTemplates: false,
    canReadOwnPersonnelFile: false,
    canReadAllPersonnelFiles: false,
    canReadDepartmentPersonnelFiles: false,
    canUploadPersonnelFile: false,
    canDeletePersonnelFile: false,
    canManageDepartments: false,
    canReadDepartments: false,
    canReadHrNotes: false,
    canImportHrDirectory: false,
  },
};

export const rolePermissions: Record<Role, RolePermissions> = {
  ...rolePermissionMatrix,
  HMS_KOORDINATOR: rolePermissionMatrix.HMS,
};

export function mergeRolePermissions(roles: readonly Role[]): RolePermissions {
  const unique = [...new Set(roles)];
  const base = rolePermissions[unique[0]];
  const merged = { ...base };
  for (const role of unique.slice(1)) {
    const perms = rolePermissions[role];
    for (const key of Object.keys(merged) as Array<keyof RolePermissions>) {
      merged[key] = Boolean(merged[key] || perms[key]);
    }
  }
  return merged;
}

export function mergePermissionSets(sets: readonly RolePermissions[]): RolePermissions {
  const [first, ...rest] = sets;
  const merged = { ...first };
  for (const perms of rest) {
    for (const key of Object.keys(merged) as Array<keyof RolePermissions>) {
      merged[key] = Boolean(merged[key] || perms[key]);
    }
  }
  return merged;
}

/**
 * Hent tilganger for en rolle, eventuelt slått sammen med tilleggsroller.
 */
export function getPermissions(
  role: Role,
  extraRoles?: string | readonly Role[] | null,
): RolePermissions {
  const roles = membershipRoles(role, extraRoles);
  if (roles.length <= 1) return rolePermissions[role];
  return mergeRolePermissions(roles);
}

/**
 * Sjekk om en rolle har en spesifikk tilgang
 */
export function hasPermission(
  role: Role,
  permission: keyof RolePermissions,
  extraRoles?: string | readonly Role[] | null,
): boolean {
  return getPermissions(role, extraRoles)[permission];
}

/**
 * Hent synlig navigasjon for en rolle, inkludert tilleggsroller.
 */
export function getVisibleNavItems(role: Role, extraRoles?: string | readonly Role[] | null) {
  const perms = getPermissions(role, extraRoles);

  return {
    dashboard: perms.canAccessDashboard,
    documents: perms.canReadDocuments,
    routines: perms.canReadRoutines,
    risks: perms.canReadRisks,
    riskRegister: perms.canReadRisks,
    incidents: perms.canReadIncidents || perms.canCreateIncidents,
    assignments: perms.canReadIncidents,
    hseStatistics: perms.canReadIncidents || perms.canCreateIncidents,
    ruh: perms.canReadRuh || perms.canCreateRuh,
    sja: perms.canReadSja || perms.canCreateSja,
    moc: perms.canReadMoc || perms.canReadOwnMoc || perms.canCreateMoc,
    inspections: perms.canReadInspections,
    chemicals: perms.canReadChemicals,
    training: perms.canReadOwnTraining || perms.canReadAllTraining,
    audits: perms.canReadAudits,
    managementReviews: perms.canReadManagementReviews,
    annualHmsPlan: perms.canReadManagementReviews,
    meetings: perms.canReadMeetings,
    whistleblowing: perms.canViewWhistleblowing,
    confidentialTasks: false,
    actions: perms.canReadActions,
    goals: perms.canReadGoals,
    environment: perms.canReadEnvironment,
    feedback: perms.canReadOwnFeedback || perms.canReadAllFeedback || perms.canCreateFeedback,
    complaints: perms.canCreateIncidents,
    settings: perms.canReadSettings,
    timeRegistration: perms.canAccessTimeRegistration,
    fieldProject: perms.canCreateFieldProject,
    invoiceProject: perms.canInvoiceProject,
    approveTimesheet: perms.canApproveTimesheet,
    legalRegister: perms.canReadLegalRegister,
    exposureRegister: perms.canReadExposureRegister,
    constructionCompliance: perms.canReadConstructionCompliance,
    hmsTavle: perms.canViewHmsTavle || perms.canManageHmsTavle,
    employeeReviews: perms.canReadOwnEmployeeReviews || perms.canReadAllEmployeeReviews,
    absence: perms.canReadOwnAbsence || perms.canReadAllAbsence,
    boarding: perms.canReadOwnBoarding || perms.canReadAllBoarding,
    personnelArchive: perms.canReadAllPersonnelFiles || perms.canReadDepartmentPersonnelFiles,
    departments: perms.canReadDepartments,
    hr:
      perms.canReadAllPersonnelFiles ||
      perms.canReadDepartmentPersonnelFiles ||
      perms.canReadOwnAbsence ||
      perms.canReadAllAbsence ||
      perms.canReadOwnBoarding ||
      perms.canReadAllBoarding ||
      perms.canReadOwnEmployeeReviews ||
      perms.canReadAllEmployeeReviews ||
      perms.canReadDepartments,
    ikMat: perms.canReadInspections,
    skjenking: perms.canReadInspections,
    aktivitetssikkerhet: perms.canReadInspections,
    transport: perms.canReadInspections,
    bhtNattarbeid: perms.canReadDocuments,
    beredskap: perms.canReadIncidents,
    support: true, // Alle innloggede brukere kan kontakte HMS-representanter
    benchmark: perms.canReadIncidents || perms.canViewAnalytics,
    hmsHandbok: perms.canReadDocuments || perms.canReadRoutines,
    hmsCockpit: perms.canReadDocuments,
    templates: perms.canReadDocuments || perms.canReadRoutines,
    forms: perms.canFillForms || perms.canCreateDocuments,
    checklists: perms.canReadChecklists || perms.canFillChecklists,
  };
}

export type VisibleNavItems = ReturnType<typeof getVisibleNavItems>;

export function emptyVisibleNavItems(): VisibleNavItems {
  const keys = Object.keys(getVisibleNavItems("ANSATT")) as Array<keyof VisibleNavItems>;
  return Object.fromEntries(keys.map((key) => [key, false])) as VisibleNavItems;
}

/**
 * ANSATT kan opprette prosjekt bare når bedriften har slått det på.
 * Leder, HMS og admin følger rollematrisen.
 */
export function withEmployeeProjectCreateSetting(
  role: Role,
  permissions: RolePermissions,
  employeesCanCreateProjects: boolean
): RolePermissions {
  if (role !== "ANSATT") return permissions;
  return { ...permissions, canCreateFieldProject: employeesCanCreateProjects };
}

/**
 * Hent rolle-navn på norsk
 */
export function getRoleDisplayName(role: Role): string {
  const roleNames: Record<Role, string> = {
    ADMIN: "Administrator",
    HMS: "HMS-ansvarlig",
    HMS_KOORDINATOR: "HMS-koordinator",
    LEDER: "Leder",
    HR: "HR",
    VERNEOMBUD: "Verneombud",
    ANSATT: "Ansatt",
    BHT: "Bedriftshelsetjeneste",
    REVISOR: "Revisor",
    VARSLINGSANSVARLIG: "Varslingsansvarlig",
  };
  return roleNames[role];
}

/**
 * Hent rolle-beskrivelse
 */
export function getRoleDescription(role: Role): string {
  const descriptions: Record<Role, string> = {
    ADMIN: "Full tilgang til alle funksjoner i bedriften",
    HMS: "Administrerer HMS-systemet og har full tilgang til HMS-relaterte funksjoner",
    HMS_KOORDINATOR:
      "Koordinerer det systematiske HMS-arbeidet (internkontrollforskriften § 5, AML § 3-1). Samme tilgang som HMS-ansvarlig.",
    LEDER: "Kan administrere sin avdeling og håndtere HMS-oppgaver",
    HR: "Administrerer personal, avdelinger og ansettelsesforhold. Ingen tilgang til HMS-kjerne (GDPR art. 5)",
    VERNEOMBUD: "Kan rapportere avvik, risikovurderinger og delta i HMS-arbeid",
    ANSATT: "Kan rapportere avvik, fylle ut skjemaer og lese dokumenter",
    BHT: "Lesetilgang til alt og kan rapportere hendelser og risikovurderinger",
    REVISOR: "Kun lesetilgang til alle HMS-data for revisjonsformål",
    VARSLINGSANSVARLIG:
      "Mottar og behandler kun varslingssaker. Ingen tilgang til avvik, RUH eller annen HMS-behandling (AML kap. 2 A, GDPR art. 5 formålsbegrensning).",
  };
  return descriptions[role];
}

export function getInvitableRoles(actorRole: Role): Role[] {
  if (actorRole === "ADMIN") {
    return ["ANSATT", "LEDER", "HMS", "HMS_KOORDINATOR", "HR", "VERNEOMBUD", "BHT", "REVISOR", "VARSLINGSANSVARLIG", "ADMIN"];
  }
  if (actorRole === "HR") {
    return ["ANSATT", "LEDER", "VERNEOMBUD"];
  }
  if (actorRole === "HMS" || actorRole === "HMS_KOORDINATOR") {
    return ["ANSATT", "LEDER", "VERNEOMBUD"];
  }
  return [];
}

