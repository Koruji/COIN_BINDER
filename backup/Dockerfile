FROM postgres:18-alpine
RUN apk add --no-cache rclone
COPY --chmod=755 backup.sh /usr/local/bin/backup
ENV RCLONE_S3_FORCE_PATH_STYLE=false
USER postgres
ENTRYPOINT []
CMD ["backup"]
