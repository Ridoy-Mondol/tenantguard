import type { Lead, LeadNote, Organization, OrganizationMember, Profile, SecurityFinding } from './types';
// Presentation fixtures only. No real identities, database reads, or test results.
export const sampleProfile: Profile = { id: 'profile-alex', email: 'alex@acme.example', display_name: 'Alex Morgan', avatar_url: null };
export const sampleOrganizations: Organization[] = [
 { id: 'org-acme', name: 'Acme Inc.', slug: 'acme', description: 'Building better customer relationships, together.' },
 { id: 'org-north', name: 'Northstar Studio', slug: 'northstar', description: 'Our design studio workspace.' },
];
export const sampleLeads: Lead[] = [
 ['lead-1','Olivia Rhye','olivia@layers.example','Layers','Qualified','2026-12-03'],
 ['lead-2','Phoenix Baker','phoenix@sisyphus.example','Sisyphus','New','2026-12-03'],
 ['lead-3','Lana Steiner','lana@catalog.example','Catalog','Contacted','2026-12-02'],
 ['lead-4','Demi Wilkinson','demi@circooles.example','Circooles','Converted','2026-12-02'],
 ['lead-5','Drew Cano','drew@hourglass.example','Hourglass','New','2026-12-01'],
 ['lead-6','Natali Craig','natali@command.example','Command+R','Qualified','2026-12-01'],
 ['lead-7','Orlando Diggs','orlando@quotient.example','Quotient','Contacted','2026-11-30'],
 ['lead-8','Andi Lane','andi@interlock.example','Interlock','Lost','2026-11-29'],
 ['lead-9','Kate Morrison','kate@spherule.example','Spherule','Converted','2026-11-28'],
 ['lead-10','James Wilson','james@focalpoint.example','FocalPoint','Qualified','2026-11-27'],
].map(row => ({ id: row[0] ?? '', organization_id: 'org-acme', name: row[1] ?? '', email: row[2] ?? '', company: row[3] ?? '', status: row[4] as Lead['status'], created_at: row[5] ?? '' }));
export const sampleMembers: OrganizationMember[] = [
 {id:'member-1', organization_id:'org-acme', profile_id:'profile-alex',name:'Alex Morgan',email:'alex@acme.example',role:'Admin',status:'Active',joined_at:'2026-10-12'},
 {id:'member-2', organization_id:'org-acme', profile_id:'profile-sarah',name:'Sarah Johnson',email:'sarah@acme.example',role:'Admin',status:'Active',joined_at:'2026-10-14'},
 {id:'member-3', organization_id:'org-acme', profile_id:'profile-michael',name:'Michael Chen',email:'michael@acme.example',role:'Member',status:'Active',joined_at:'2026-10-16'},
 {id:'member-4', organization_id:'org-acme', profile_id:'profile-emily',name:'Emily Davis',email:'emily@acme.example',role:'Member',status:'Active',joined_at:'2026-10-19'},
 {id:'member-5', organization_id:'org-acme', profile_id:'profile-daniel',name:'Daniel Kim',email:'daniel@acme.example',role:'Member',status:'Active',joined_at:'2026-11-04'},
 {id:'member-6', organization_id:'org-acme', profile_id:'profile-jess',name:'Jessica Lee',email:'jessica@acme.example',role:'Member',status:'Active',joined_at:'2026-11-12'},
];
export const sampleNotes: LeadNote[] = [{id:'note-1',organization_id:'org-acme',lead_id:'lead-1',author_id:'profile-alex',author_name:'Alex Morgan',content:'Olivia is interested in the annual plan. Their team is growing to 20 people next quarter. Follow up with a tailored proposal on Friday.',created_at:'2026-12-03'}];
export const sampleFindings: SecurityFinding[] = [
 {id:'TG-001',title:'Cross-tenant data access',table:'leads',severity:'Critical',description:'A member of one organization could read lead records belonging to another organization.',before:'Failed',after:'Passed',fix:'Example remediation: scope SELECT policies to verified organization membership.'},
 {id:'TG-002',title:'Unauthorized lead updates',table:'leads',severity:'High',description:'Requests could update a lead without checking membership in its organization.',before:'Failed',after:'Passed',fix:'Example remediation: verify organization membership in USING and WITH CHECK policies.'},
 {id:'TG-003',title:'Cross-tenant data insertion',table:'leads',severity:'High',description:'A user could insert leads using a different organization identifier.',before:'Failed',after:'Passed',fix:'Example remediation: enforce membership for the supplied organization on insertion.'},
 {id:'TG-004',title:'Private note exposure',table:'lead_notes',severity:'Critical',description:'Private notes could be queried outside their parent organization.',before:'Failed',after:'Passed',fix:'Example remediation: verify both parent lead and organization membership.'},
 {id:'TG-005',title:'Organization role escalation',table:'organization_members',severity:'Critical',description:'Regular members could promote themselves to administrator.',before:'Failed',after:'Failed',fix:'Pending example remediation: restrict role changes to organization administrators.'},
 {id:'TG-006',title:'Access after membership removal',table:'organization_members',severity:'High',description:'A removed member retained access to organization records.',before:'Failed',after:'Passed',fix:'Example remediation: resolve current membership for every protected operation.'},
];
