import Image from "next/image";
import { useState } from "react";

const remote = /^https:\/\/(?:api\.djelis\.com\/api\/v1\/media\/covers\/[^/?#]+|i\.ytimg\.com\/vi\/[\w-]{11}\/hqdefault\.jpg)$/;

export default function Cover({ item, ...props }) {
  const [unavailable, setUnavailable] = useState(false);
  const src = unavailable ? "/icons/djelis-512.png" : item.image;
  return <Image src={src} unoptimized={!remote.test(src)} alt="" width={420} height={246}
    sizes="(max-width: 760px) 50vw, 320px" {...props} onError={() => setUnavailable(true)} />;
}
