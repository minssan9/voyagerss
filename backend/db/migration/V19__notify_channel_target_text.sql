-- Widen notify_channel.target for WEBPUSH subscription JSON arrays.

ALTER TABLE `notify_channel` MODIFY `target` TEXT NULL;