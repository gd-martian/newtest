export interface Invitation {
  id: string;
  girlName: string;
  dates: string[];
  venues: string[];
  senderEmail: string;
  message: string;
  createdAt: string;
}

export interface InvitationResponse {
  id: string;
  invitationId: string;
  girlName: string;
  selectedDay: string;
  selectedVenue: string;
  acceptedAt: string;
}
