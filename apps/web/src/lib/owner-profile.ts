/** 프로필 카드에 보여 줄 홈 주인의 모습입니다. */
export interface Profile {
  readonly name: string;
  readonly statusMessage: string;
  /** 주인의 캐릭터 그림 주소입니다. */
  readonly picture: string;
}

/**
 * 계정이 생기기 전인 지금은 운영자의 홈 하나뿐이라 운영자의 프로필을 여기 적어 둡니다.
 * 계정이 생기면 카드는 그대로 두고 이 값의 출처만 서버로 바꿉니다. 글은 배포(이슈 #64 의 PR 7) 전에 정합니다.
 */
export const OWNER_PROFILE: Profile = {
  name: "운영자",
  statusMessage: "놀러 와 주셔서 고마워요",
  picture: "/owner-character.png",
};
