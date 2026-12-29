import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
} from "firebase/firestore";
import { getDownloadURL, ref, uploadBytes } from "firebase/storage";
import { db, storage } from "./firebase";
import { validateAnnouncement } from "./announcement-content";
import type { Announcement } from "@/types";

const ANNOUNCEMENTS_COLLECTION =
  process.env.NEXT_PUBLIC_TEST_MODE === "true"
    ? "test-announcements"
    : "announcements";

export async function uploadAnnouncementImage(file: File): Promise<string> {
  const extensions: Record<string, string> = {
    "image/jpeg": "jpg",
    "image/png": "png",
    "image/webp": "webp",
    "image/gif": "gif",
  };
  const extension = extensions[file.type];
  if (!extension) throw new Error("Choose a JPEG, PNG, WebP, or GIF image.");
  if (file.size <= 0 || file.size > 5 * 1024 * 1024) {
    throw new Error("Image must be non-empty and no larger than 5 MB.");
  }
  try {
    const reference = ref(
      storage,
      `${process.env.NEXT_PUBLIC_TEST_MODE === "true" ? "test-announcements" : "announcements"}/${crypto.randomUUID()}.${extension}`,
    );
    await uploadBytes(reference, file, { contentType: file.type });
    return await getDownloadURL(reference);
  } catch {
    throw new Error(
      "Could not upload image. Check your connection and Firebase Storage permissions, then try again.",
    );
  }
}

export function subscribeAnnouncements(
  onChange: (items: Announcement[]) => void,
  onError: (error: Error) => void,
) {
  return onSnapshot(
    collection(db, ANNOUNCEMENTS_COLLECTION),
    (snapshot) => {
      const items = snapshot.docs.map(
        (document) => ({ ...document.data(), id: document.id }) as Announcement,
      );
      onChange(
        items.sort(
          (first, second) =>
            first.sortOrder - second.sortOrder ||
            first.id.localeCompare(second.id),
        ),
      );
    },
    onError,
  );
}

export async function saveAnnouncement(
  value: Omit<Announcement, "id">,
  id?: string,
): Promise<string> {
  validateAnnouncement(value);
  const reference = id
    ? doc(db, ANNOUNCEMENTS_COLLECTION, id)
    : doc(collection(db, ANNOUNCEMENTS_COLLECTION));
  const {
    titleSv,
    title,
    messageSv,
    message,
    image,
    imageAltSv,
    imageAlt,
    linkUrl,
    linkLabelSv,
    linkLabel,
    published,
    sortOrder,
    startsAt,
    endsAt,
    theme = "midnight",
    headingFont = "display",
    bodyFont = "body",
  } = value;
  await setDoc(reference, {
    titleSv,
    title,
    messageSv,
    message,
    image,
    imageAltSv,
    imageAlt,
    linkUrl,
    linkLabelSv,
    linkLabel,
    published,
    sortOrder,
    startsAt,
    endsAt,
    theme,
    headingFont,
    bodyFont,
    updatedAt: serverTimestamp(),
  });
  return reference.id;
}

export async function deleteAnnouncement(id: string): Promise<void> {
  await deleteDoc(doc(db, ANNOUNCEMENTS_COLLECTION, id));
}
