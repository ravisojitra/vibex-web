import Image from "next/image";
import type { Attachment } from "@/types/chat";
import { Loader } from "./elements/loader";
import { X } from "lucide-react";

export const PreviewAttachment = ({
  attachment,
  isUploading = false,
  onRemove,
}: {
  attachment: Attachment;
  isUploading?: boolean;
  onRemove?: () => void;
}) => {
  const { name, url, contentType } = attachment;

  return (
    <div
      className="group relative size-14 shrink-0 rounded-lg border border-border/50 bg-muted overflow-visible"
      data-testid="input-attachment-preview"
    >
      <div className="size-full overflow-hidden rounded-lg">
        {contentType?.startsWith("image") ? (
          <Image
            alt={name ?? "An image attachment"}
            className="size-full object-cover"
            height={64}
            src={url}
            width={64}
          />
        ) : (
          <div className="flex size-full items-center justify-center text-muted-foreground text-xs">
            File
          </div>
        )}

        {isUploading && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/50">
            <Loader size={16} />
          </div>
        )}
      </div>

      {onRemove && !isUploading && (
        <button
          className="absolute -right-1.5 -top-1.5 z-10 flex size-5 items-center justify-center rounded-full bg-background border border-border text-foreground shadow-lg transition-all hover:bg-muted hover:scale-110"
          onClick={onRemove}
          type="button"
        >
          <X size={12} strokeWidth={2.5} />
        </button>
      )}

      {/* <div className="absolute inset-x-0 bottom-0 truncate bg-linear-to-t from-black/80 to-transparent px-1 py-0.5 text-[10px] text-white">
        {name}
      </div> */}
    </div>
  );
};
