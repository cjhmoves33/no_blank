export interface Profile {
  readonly name: string;
  readonly statusMessage: string;
  readonly characterPicture: string;
}

export const OWNER_PROFILE: Profile = {
  name: "운영자",
  statusMessage: "놀러 와 주셔서 고마워요",
  characterPicture: "/owner-character.png",
};
