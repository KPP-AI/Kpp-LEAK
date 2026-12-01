import React, {useEffect, useMemo, useState} from 'react';
import {Camera} from 'lucide-react';
import {LeakPhoto} from '../types/leak';
import {getPhotoCandidateUrls} from '../utils/photoUtils';

interface LeakPhotoImageProps {
  photo: LeakPhoto;
  alt: string;
  className?: string;
}

export const LeakPhotoImage: React.FC<LeakPhotoImageProps> = ({
  photo,
  alt,
  className = '',
}) => {
  const candidates = useMemo(() => getPhotoCandidateUrls(photo), [photo]);
  const [attemptIdx, setAttemptIdx] = useState(0);
  const [exhausted, setExhausted] = useState(false);

  useEffect(() => {
    setAttemptIdx(0);
    setExhausted(false);
  }, [photo.id, photo.url, photo.driveFileId, photo.driveUrl]);

  const currentSrc = candidates[attemptIdx];

  if (!currentSrc || exhausted) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-slate-100 dark:bg-slate-800 text-slate-400 ${className}`}
      >
        <Camera className="w-4 h-4" />
      </div>
    );
  }

  return (
    <img
      src={currentSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      className={className}
      onError={() => {
        if (attemptIdx + 1 < candidates.length) {
          setAttemptIdx((idx) => idx + 1);
        } else {
          setExhausted(true);
        }
      }}
    />
  );
};
