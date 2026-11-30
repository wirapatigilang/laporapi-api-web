declare global {
	namespace App {
		interface Locals {
			user: SessionUser | null;
			token: string | null;
			sessionExpired?: boolean;
		}
	}
	interface SessionUser {
		id: string;
		name: string;
		phoneNumber: string;
		role: 'CITIZEN' | 'ADMIN' | 'SECTOR_ADMIN' | 'POLICE_OFFICER' | 'AGENCY_OFFICER';
		policeSector: { id: string; name: string } | null;
		agency: { id: string; name: string } | null;
	}
}

export {};
