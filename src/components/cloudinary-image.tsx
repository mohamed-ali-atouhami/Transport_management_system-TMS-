"use client";

import { isCloudinaryImageUrlForAccount } from "@/lib/cloudinary/upload-policy";
import { cn } from "@/lib/utils";
import Image from "next/image";

type CloudinaryImageProps = {
  src: string;
  alt: string;
  className?: string;
  width: number;
  height: number;
  sizes?: string;
  priority?: boolean;
};

/**
 * Uses next/image for HTTPS Cloudinary URLs; keeps a plain img for local data: previews.
 */
export function CloudinaryImage({
  src,
  alt,
  className,
  width,
  height,
  sizes,
  priority,
}: CloudinaryImageProps) {
  const cloudName = process.env.NEXT_PUBLIC_CLOUDINARY_CLOUD_NAME ?? "";

  if (src.startsWith("data:")) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- upload preview before HTTPS URL exists
      <img src={src} alt={alt} className={className} width={width} height={height} />
    );
  }

  if (!isCloudinaryImageUrlForAccount(src, cloudName)) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- non-Cloudinary fallback
      <img src={src} alt={alt} className={className} width={width} height={height} />
    );
  }

  return (
    <Image
      src={src}
      alt={alt}
      width={width}
      height={height}
      sizes={sizes}
      priority={priority}
      className={cn("object-cover", className)}
    />
  );
}